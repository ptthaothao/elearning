import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  QuestionAttemptResponse,
  QuestionDifficulty,
  QuestionForPractice,
  QuestionType,
} from "@study-platform/contracts";

// Sprint 3 #6/#7 — question.ts: lấy câu hỏi để làm (strip is_correct), chấm
// 1 câu qua RPC apply_question_attempt() (so với is_correct đọc từ DB trong
// Postgres function, không tin client — xem migration
// 20260831060000_apply_question_attempt_fn.sql).

// Sprint 3 seed helpers — mở rộng scripts/seed-content.ts để demo/verify
// practice mode + mastery end-to-end (không phải nội dung thật, đó là
// Sprint 6 §7 #2). question KHÔNG có cột "code" như course/lesson (đúng
// schema mục 2.4), nên idempotent bằng cách tìm theo (course_id, source) —
// "source" dùng như slug tự đặt cho seed, không phải cột unique ở DB.

export interface UpsertSkillInput {
  courseCode: string;
  code: string;
  name: string;
}

export async function upsertSkill(client: SupabaseClient, input: UpsertSkillInput) {
  const { data: course, error: courseError } = await client
    .from("course")
    .select("id")
    .eq("code", input.courseCode)
    .single();

  if (courseError || !course) {
    throw new Error(`Không tìm thấy course code="${input.courseCode}": ${courseError?.message}`);
  }

  const { data, error } = await client
    .from("skill")
    .upsert(
      { course_id: course.id, code: input.code, name: input.name },
      { onConflict: "course_id,code" },
    )
    .select("id, code")
    .single();

  if (error || !data) {
    throw new Error(`upsertSkill thất bại code="${input.code}": ${error?.message}`);
  }
  return data;
}

export interface UpsertQuestionInput {
  courseCode: string;
  source: string;
  // Cố định id ở lần seed để lesson .md (mini_quiz block) tham chiếu được
  // trước khi biết id do DB tự sinh (question không có cột "code"/"slug"
  // như course/lesson). Optional — chỉ cần cho question dùng trong mini_quiz.
  id?: string;
  questionType: QuestionType;
  difficulty: QuestionDifficulty;
  content: Record<string, unknown>;
  explanation?: Record<string, unknown> | null;
  status?: "draft" | "published" | "archived";
  options: Array<{ content: Record<string, unknown>; isCorrect: boolean; sortOrder: number }>;
  skills: Array<{ code: string; weight: number }>;
}

export async function upsertQuestion(client: SupabaseClient, input: UpsertQuestionInput) {
  const { data: course, error: courseError } = await client
    .from("course")
    .select("id")
    .eq("code", input.courseCode)
    .single();

  if (courseError || !course) {
    throw new Error(`Không tìm thấy course code="${input.courseCode}": ${courseError?.message}`);
  }

  const { data: existing } = await client
    .from("question")
    .select("id")
    .eq("course_id", course.id)
    .eq("source", input.source)
    .maybeSingle<{ id: string }>();

  const questionRow: {
    id?: string;
    course_id: string;
    question_type: QuestionType;
    difficulty: QuestionDifficulty;
    content: Record<string, unknown>;
    explanation: Record<string, unknown> | null;
    source: string;
    status: "draft" | "published" | "archived";
  } = {
    course_id: course.id,
    question_type: input.questionType,
    difficulty: input.difficulty,
    content: input.content,
    explanation: input.explanation ?? null,
    source: input.source,
    status: input.status ?? "draft",
  };
  if (input.id) {
    questionRow.id = input.id;
  }

  const questionId = existing
    ? existing.id
    : await (async () => {
        const { data, error } = await client
          .from("question")
          .insert(questionRow)
          .select("id")
          .single();
        if (error || !data) {
          throw new Error(`Insert question source="${input.source}" thất bại: ${error?.message}`);
        }
        return data.id as string;
      })();

  if (existing) {
    const { error } = await client.from("question").update(questionRow).eq("id", questionId);
    if (error) {
      throw new Error(`Update question source="${input.source}" thất bại: ${error.message}`);
    }
  }

  // Idempotent kiểu "replace all" — cùng cách tiếp cận với lesson_block ở
  // curriculum.ts (upsertLesson). KHÁC lesson_block: question_option có
  // deferred constraint trigger (single_choice phải đúng 1 option is_correct,
  // migration 20260831080000) áp cho MỌI transaction, kể cả riêng lẻ —
  // `.delete()` rồi `.insert()` qua supabase-js là 2 REQUEST/TRANSACTION
  // riêng biệt, nên xoá hết (0 option, vi phạm) tự nó đã bị trigger chặn
  // ngay khi DELETE đó chưa kịp có INSERT theo sau (bug tự phát hiện khi
  // seed lại toan-1, xem migration 20260831090000). Phải gộp xoá+ghi vào 1
  // hàm Postgres (replace_question_options) để cùng 1 transaction, deferred
  // trigger chỉ đánh giá đúng 1 lần sau khi xong cả 2 bước.
  const { error: replaceOptionsError } = await client.rpc("replace_question_options", {
    p_question_id: questionId,
    p_options: input.options.map((o) => ({
      content: o.content,
      isCorrect: o.isCorrect,
      sortOrder: o.sortOrder,
    })),
  });
  if (replaceOptionsError) {
    throw new Error(
      `replace_question_options thất bại source="${input.source}": ${replaceOptionsError.message}`,
    );
  }

  await client.from("question_skill").delete().eq("question_id", questionId);
  if (input.skills.length > 0) {
    const { data: skillRows, error: skillError } = await client
      .from("skill")
      .select("id, code")
      .eq("course_id", course.id)
      .in("code", input.skills.map((s) => s.code));

    if (skillError) {
      throw new Error(`Đọc skill thất bại: ${skillError.message}`);
    }

    const skillIdByCode = new Map((skillRows ?? []).map((s) => [s.code, s.id]));
    const links = input.skills.map((s) => {
      const skillId = skillIdByCode.get(s.code);
      if (!skillId) {
        throw new Error(`Không tìm thấy skill code="${s.code}" cho question source="${input.source}"`);
      }
      return { question_id: questionId, skill_id: skillId, weight: s.weight };
    });

    const { error } = await client.from("question_skill").insert(links);
    if (error) {
      throw new Error(`Insert question_skill thất bại source="${input.source}": ${error.message}`);
    }
  }

  return { id: questionId, source: input.source };
}

export class QuestionNotFoundError extends Error {
  constructor(public readonly questionId: string) {
    super(`Không tìm thấy question id="${questionId}" (chưa published hoặc bị RLS chặn).`);
    this.name = "QuestionNotFoundError";
  }
}

export class UnsupportedQuestionTypeError extends Error {
  constructor(public readonly questionId: string) {
    super(`question id="${questionId}" có question_type chưa hỗ trợ chấm điểm (chỉ single_choice/multi_choice).`);
    this.name = "UnsupportedQuestionTypeError";
  }
}

interface RawQuestionOption {
  id: string;
  content: Record<string, unknown>;
}

interface RawQuestionForPractice {
  id: string;
  question_type: QuestionForPractice["questionType"];
  difficulty: QuestionForPractice["difficulty"];
  content: Record<string, unknown>;
  question_option: RawQuestionOption[];
}

// S2-058-style discipline (curriculum.ts) — select TƯỜNG MINH từng cột,
// KHÔNG BAO GIỜ select is_correct trong đường lấy câu hỏi để làm bài.
export async function getQuestionForPractice(
  client: SupabaseClient,
  questionId: string,
): Promise<QuestionForPractice | null> {
  const { data, error } = await client
    .from("question")
    .select(
      "id, question_type, difficulty, content, question_option (id, content)",
    )
    .eq("id", questionId)
    .maybeSingle<RawQuestionForPractice>();

  if (error) {
    throw new Error(`getQuestionForPractice thất bại questionId="${questionId}": ${error.message}`);
  }
  if (!data) {
    return null; // không tồn tại, chưa published, hoặc bị RLS chặn
  }

  return {
    id: data.id,
    questionType: data.question_type,
    difficulty: data.difficulty,
    content: data.content,
    options: data.question_option.map((o) => ({ id: o.id, content: o.content })),
  };
}

// Dùng để nhúng options vào lesson_block content (mini_quiz, mục 5.1) — cùng
// discipline không lộ is_correct, tách riêng khỏi getQuestionForPractice vì
// curriculum.ts chỉ cần options, không cần question_type/difficulty.
export async function getQuestionOptionsForDisplay(
  client: SupabaseClient,
  questionId: string,
): Promise<Array<{ id: string; content: Record<string, unknown> }>> {
  const { data, error } = await client
    .from("question_option")
    .select("id, content")
    .eq("question_id", questionId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`getQuestionOptionsForDisplay thất bại questionId="${questionId}": ${error.message}`);
  }

  return (data ?? []) as Array<{ id: string; content: Record<string, unknown> }>;
}

export type QuestionAttemptSourceType = "practice" | "assessment";

interface ApplyQuestionAttemptRpcResult {
  is_correct: boolean;
  correct_option_ids: string[];
  explanation: Record<string, unknown> | null;
  updated_mastery: Array<{
    skill_id: string;
    skill_name: string;
    mastery_score: number;
    confidence: number;
  }>;
}

// mục 5.2 — POST /api/questions/:id/attempt. Toàn bộ chấm điểm + ghi
// user_question_attempt + upsert mistake_bank_review + update mastery chạy
// atomic trong 1 lời gọi RPC (xem cảnh báo kiến trúc ở đầu file SQL function).
export async function submitQuestionAttempt(
  client: SupabaseClient,
  learnerId: string,
  questionId: string,
  selectedOptionIds: string[],
  timeSpentSeconds: number | undefined,
  source: { type: QuestionAttemptSourceType; id?: string | null },
): Promise<QuestionAttemptResponse> {
  const { data, error } = await client.rpc("apply_question_attempt", {
    p_learner_id: learnerId,
    p_question_id: questionId,
    p_selected_option_ids: selectedOptionIds,
    p_time_spent_seconds: timeSpentSeconds ?? null,
    p_source_type: source.type,
    p_source_id: source.id ?? null,
  });

  if (error) {
    if (error.message.includes("QUESTION_NOT_FOUND")) {
      throw new QuestionNotFoundError(questionId);
    }
    if (error.message.includes("UNSUPPORTED_QUESTION_TYPE")) {
      throw new UnsupportedQuestionTypeError(questionId);
    }
    throw new Error(`submitQuestionAttempt thất bại questionId="${questionId}": ${error.message}`);
  }

  const result = data as ApplyQuestionAttemptRpcResult;

  return {
    isCorrect: result.is_correct,
    correctOptionIds: result.correct_option_ids,
    explanation: result.explanation,
    updatedMastery: result.updated_mastery.map((m) => ({
      skillId: m.skill_id,
      skillName: m.skill_name,
      masteryScore: m.mastery_score,
      confidence: m.confidence,
    })),
  };
}
