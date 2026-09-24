import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CourseTreeResponse,
  LessonBlockType,
  LessonDetailResponse,
  LessonProgressStatus,
} from "@study-platform/contracts";
import { getQuestionForPractice } from "./question";

// KHUNG cho Sprint 1 #7 — chỉ đủ để seed script upsert course/module/lesson
// idempotent theo code/slug. Domain logic đầy đủ (getCourseTree, getLessonById,
// strip is_correct...) làm ở Sprint 2 #2.

export interface UpsertEducationLevelInput {
  code: string;
  label: string;
  sortOrder: number;
}

export async function upsertEducationLevel(
  client: SupabaseClient,
  input: UpsertEducationLevelInput,
) {
  const { data, error } = await client
    .from("education_level")
    .upsert(
      { code: input.code, label: input.label, sort_order: input.sortOrder },
      { onConflict: "code" },
    )
    .select("id, code")
    .single();

  if (error || !data) {
    throw new Error(
      `upsertEducationLevel thất bại code="${input.code}": ${error?.message}`,
    );
  }
  return data;
}

export interface UpsertLearningProgramInput {
  educationLevelCode: string;
  code: string;
  name: string;
  description?: string | null;
}

export async function upsertLearningProgram(
  client: SupabaseClient,
  input: UpsertLearningProgramInput,
) {
  const { data: level, error: levelError } = await client
    .from("education_level")
    .select("id")
    .eq("code", input.educationLevelCode)
    .single();

  if (levelError || !level) {
    throw new Error(
      `Không tìm thấy education_level code="${input.educationLevelCode}": ${levelError?.message}`,
    );
  }

  const { data, error } = await client
    .from("learning_program")
    .upsert(
      {
        education_level_id: level.id,
        code: input.code,
        name: input.name,
        description: input.description ?? null,
      },
      { onConflict: "code" },
    )
    .select("id, code")
    .single();

  if (error || !data) {
    throw new Error(
      `upsertLearningProgram thất bại code="${input.code}": ${error?.message}`,
    );
  }
  return data;
}

export interface UpsertCourseInput {
  learningProgramCode: string;
  code: string;
  name: string;
  displayLabel?: string | null;
  sortOrder?: number;
  status?: "draft" | "published" | "archived";
}

export async function upsertCourse(
  client: SupabaseClient,
  input: UpsertCourseInput,
) {
  const { data: program, error: programError } = await client
    .from("learning_program")
    .select("id")
    .eq("code", input.learningProgramCode)
    .single();

  if (programError || !program) {
    throw new Error(
      `Không tìm thấy learning_program code="${input.learningProgramCode}": ${programError?.message}`,
    );
  }

  const { data, error } = await client
    .from("course")
    .upsert(
      {
        learning_program_id: program.id,
        code: input.code,
        name: input.name,
        display_label: input.displayLabel ?? null,
        sort_order: input.sortOrder ?? 0,
        status: input.status ?? "draft",
      },
      { onConflict: "code" },
    )
    .select("id, code")
    .single();

  if (error || !data) {
    throw new Error(`upsertCourse thất bại code="${input.code}": ${error?.message}`);
  }

  return data;
}

export interface UpsertModuleInput {
  courseCode: string;
  code: string;
  name: string;
  sortOrder?: number;
}

export async function upsertModule(
  client: SupabaseClient,
  input: UpsertModuleInput,
) {
  const { data: course, error: courseError } = await client
    .from("course")
    .select("id")
    .eq("code", input.courseCode)
    .single();

  if (courseError || !course) {
    throw new Error(
      `Không tìm thấy course code="${input.courseCode}": ${courseError?.message}`,
    );
  }

  const { data, error } = await client
    .from("module")
    .upsert(
      {
        course_id: course.id,
        code: input.code,
        name: input.name,
        sort_order: input.sortOrder ?? 0,
      },
      { onConflict: "course_id,code" },
    )
    .select("id, code")
    .single();

  if (error || !data) {
    throw new Error(`upsertModule thất bại code="${input.code}": ${error?.message}`);
  }

  return data;
}

export interface UpsertLessonInput {
  courseCode: string;
  moduleCode: string;
  slug: string;
  title: string;
  estimatedMinutes?: number | null;
  status?: "draft" | "published" | "archived";
  sortOrder?: number;
  blocks?: Array<{
    blockType: LessonBlockType;
    sortOrder: number;
    content: Record<string, unknown>;
  }>;
}

export async function upsertLesson(
  client: SupabaseClient,
  input: UpsertLessonInput,
) {
  const { data: mod, error: moduleError } = await client
    .from("module")
    .select("id, course_id, course:course_id(code)")
    .eq("code", input.moduleCode)
    .single();

  if (moduleError || !mod) {
    throw new Error(
      `Không tìm thấy module code="${input.moduleCode}": ${moduleError?.message}`,
    );
  }

  const { data: lesson, error: lessonError } = await client
    .from("lesson")
    .upsert(
      {
        module_id: mod.id,
        slug: input.slug,
        title: input.title,
        estimated_minutes: input.estimatedMinutes ?? 10,
        status: input.status ?? "draft",
        sort_order: input.sortOrder ?? 0,
      },
      { onConflict: "module_id,slug" },
    )
    .select("id, slug")
    .single();

  if (lessonError || !lesson) {
    throw new Error(
      `upsertLesson thất bại slug="${input.slug}": ${lessonError?.message}`,
    );
  }

  if (input.blocks) {
    // Idempotent kiểu "replace all": xoá block cũ của lesson rồi insert lại
    // theo thứ tự file — đơn giản hơn diff từng block, chấp nhận được vì
    // seed script chạy 1 lần bởi chính team (mục 7.5 system-design).
    const { error: deleteError } = await client
      .from("lesson_block")
      .delete()
      .eq("lesson_id", lesson.id);
    if (deleteError) {
      throw new Error(`Xoá lesson_block cũ thất bại: ${deleteError.message}`);
    }

    if (input.blocks.length > 0) {
      const { error: insertError } = await client.from("lesson_block").insert(
        input.blocks.map((block) => ({
          lesson_id: lesson.id,
          block_type: block.blockType,
          sort_order: block.sortOrder,
          content: block.content,
        })),
      );
      if (insertError) {
        throw new Error(`Insert lesson_block thất bại: ${insertError.message}`);
      }
    }
  }

  return lesson;
}

// Sprint 2 #2 — getCourseTree/getLessonById.
//
// Tách làm 3 hàm để trang course overview (FE) cache được đúng phần "giống
// nhau cho mọi user" (course/module/lesson published) qua unstable_cache
// (mục 8 #12 system-design), còn phần lesson_progress (riêng từng learner)
// luôn đọc live, không cache:
//   - getPublishedCourseContent: dùng được với service client (bypass RLS)
//     vì tự lọc `status = 'published'` ngay trong query, KHÔNG dựa vào RLS —
//     bắt buộc nếu gọi bằng service client vì lúc đó RLS không còn tác dụng.
//   - getLessonProgressMap: luôn cần request-bound client (RLS theo learner).
//   - attachProgressToCourseContent: hàm thuần, ghép 2 phần trên lại.
// getCourseTree() giữ nguyên làm API tiện dụng cho route handler (dùng
// request-bound client cho cả 2 bước, không cache) — không đổi behaviour.

export interface CourseContentLesson {
  id: string;
  slug: string;
  title: string;
  estimatedMinutes: number | null;
  sortOrder: number;
}

export interface CourseContentModule {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  lessons: CourseContentLesson[];
}

export interface CourseContent {
  id: string;
  code: string;
  name: string;
  displayLabel: string | null;
  // S2-008 fix — không đưa vào CourseTreeResponse public (attachProgressToCourseContent
  // không map field này ra ngoài), chỉ dùng nội bộ để page.tsx check program access
  // sau khi lấy content qua service client (bypass RLS, nên cần tự check chỗ này).
  learningProgramId: string;
  modules: CourseContentModule[];
}

interface RawCourseTreeLesson {
  id: string;
  slug: string;
  title: string;
  estimated_minutes: number | null;
  sort_order: number;
  status: string;
}

interface RawCourseTreeModule {
  id: string;
  code: string;
  name: string;
  sort_order: number;
  lesson: RawCourseTreeLesson[];
}

interface RawCourseTree {
  id: string;
  code: string;
  name: string;
  display_label: string | null;
  status: string;
  learning_program_id: string;
  module: RawCourseTreeModule[];
}

export async function getPublishedCourseContent(
  client: SupabaseClient,
  courseId: string,
): Promise<CourseContent | null> {
  const { data: course, error } = await client
    .from("course")
    .select(
      "id, code, name, display_label, status, learning_program_id, module (id, code, name, sort_order, lesson (id, slug, title, estimated_minutes, sort_order, status))",
    )
    .eq("id", courseId)
    .eq("status", "published")
    .maybeSingle<RawCourseTree>();

  if (error) {
    throw new Error(
      `getPublishedCourseContent thất bại courseId="${courseId}": ${error.message}`,
    );
  }
  if (!course) {
    return null; // không tồn tại, chưa published, hoặc bị RLS chặn
  }

  return {
    id: course.id,
    code: course.code,
    name: course.name,
    displayLabel: course.display_label,
    learningProgramId: course.learning_program_id,
    modules: [...course.module]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        sortOrder: m.sort_order,
        lessons: [...m.lesson]
          .filter((l) => l.status === "published")
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((l) => ({
            id: l.id,
            slug: l.slug,
            title: l.title,
            estimatedMinutes: l.estimated_minutes,
            sortOrder: l.sort_order,
          })),
      })),
  };
}

export async function getLessonProgressMap(
  client: SupabaseClient,
  learnerId: string,
  lessonIds: string[],
): Promise<Record<string, LessonProgressStatus>> {
  if (lessonIds.length === 0) {
    return {};
  }

  const { data: rows, error } = await client
    .from("lesson_progress")
    .select("lesson_id, status")
    .eq("learner_id", learnerId)
    .in("lesson_id", lessonIds);

  if (error) {
    throw new Error(`Đọc lesson_progress thất bại: ${error.message}`);
  }

  const map: Record<string, LessonProgressStatus> = {};
  for (const row of rows ?? []) {
    map[row.lesson_id] = row.status as LessonProgressStatus;
  }
  return map;
}

// S2-008 fix — dùng ở path cache service-client (courses/[id]/page.tsx) vì
// RLS không áp dụng ở đó. Không cache (giống getLessonProgressMap) vì kết quả
// phụ thuộc từng learner, không phải nội dung published dùng chung.
export async function isLearnerInProgram(
  client: SupabaseClient,
  learnerId: string,
  learningProgramId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("program_membership")
    .select("id")
    .eq("learner_id", learnerId)
    .eq("learning_program_id", learningProgramId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw new Error(
      `isLearnerInProgram thất bại learnerId="${learnerId}" learningProgramId="${learningProgramId}": ${error.message}`,
    );
  }

  return data !== null;
}

export function attachProgressToCourseContent(
  content: CourseContent,
  progressByLessonId: Record<string, LessonProgressStatus>,
): CourseTreeResponse {
  return {
    id: content.id,
    code: content.code,
    name: content.name,
    displayLabel: content.displayLabel,
    modules: content.modules.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      sortOrder: m.sortOrder,
      lessons: m.lessons.map((l) => ({
        ...l,
        progressStatus: progressByLessonId[l.id] ?? "not_started",
      })),
    })),
  };
}

export async function getCourseTree(
  client: SupabaseClient,
  courseId: string,
  learnerId: string,
): Promise<CourseTreeResponse | null> {
  const content = await getPublishedCourseContent(client, courseId);
  if (!content) {
    return null;
  }

  const lessonIds = content.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const progressByLessonId = await getLessonProgressMap(client, learnerId, lessonIds);

  return attachProgressToCourseContent(content, progressByLessonId);
}

interface RawLessonBlock {
  id: string;
  block_type: LessonBlockType;
  sort_order: number;
  content: Record<string, unknown>;
}

interface RawLessonDetail {
  id: string;
  title: string;
  estimated_minutes: number | null;
  lesson_block: RawLessonBlock[];
}

// S2-011/012/018/020 fix — content là jsonb tự do, trước đây trả nguyên xi ra
// API không qua allowlist nào. An toàn tới giờ chỉ nhờ seed data Sprint 2 chưa
// có field đáp án — nếu Sprint 3 thêm question thật và ai đó đặt tên field kiểu
// correctOptionId/explanation vào content (rất dễ xảy ra, không có schema nào
// ép), field đó lộ ra ngay lập tức. Strip theo allowlist từng block_type ngay ở
// đây để chặn cả lớp lỗi này trước khi Sprint 3 bắt đầu, không đợi có bảng
// question rồi mới lo.
// Sprint 3 #13 — mini_quiz đổi từ inline quiz tự chứa (question/options gõ
// tay) sang trỏ vào question bank thật qua questionId (khớp ví dụ mục 5.1:
// content = { questionId, options }), để wire được vào API attempt thật.
// "options" được getLessonById() TỰ nhúng vào sau khi allowlist (xem
// enrichMiniQuizOptions bên dưới), không phải field học viên/seed script
// được phép ghi trực tiếp trong content — nên KHÔNG có "options" trong
// allowlist này (nếu seed script lỡ ghi options tay, nó bị strip rồi được
// nhúng lại bằng dữ liệu thật từ question_option).
const ALLOWED_CONTENT_FIELDS: Record<LessonBlockType, readonly string[]> = {
  theory: ["text"],
  example: ["text"],
  note: ["text"],
  demo: ["text", "mediaUrl"],
  formula: ["latex"],
  // Tuyệt đối không đưa correctOptionId/explanation/isCorrect/answer... vào
  // đây — đáp án chỉ được lộ ra sau khi learner nộp bài, qua endpoint riêng
  // (Sprint 3 mục 5.1).
  mini_quiz: ["questionId"],
  practice_ref: ["questionId"],
};

function pickAllowedFields(
  content: Record<string, unknown>,
  allowedKeys: readonly string[],
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    if (key in content) {
      result[key] = content[key];
    }
  }
  return result;
}

function sanitizeBlockContent(
  blockType: LessonBlockType,
  content: Record<string, unknown>,
): Record<string, unknown> {
  const allowedKeys = ALLOWED_CONTENT_FIELDS[blockType];
  if (!allowedKeys) {
    // block_type lạ (không thuộc enum, vd dữ liệu seed lỗi) — không biết field
    // nào an toàn nên không trả field nào, chỉ để renderBlock() ở FE bỏ qua.
    return {};
  }

  const sanitized = pickAllowedFields(content, allowedKeys);

  if (blockType === "mini_quiz" && Array.isArray(sanitized.options)) {
    sanitized.options = sanitized.options.map((option: unknown) =>
      option && typeof option === "object"
        ? pickAllowedFields(option as Record<string, unknown>, ["id", "text"])
        : option,
    );
  }

  return sanitized;
}

export async function getLessonById(
  client: SupabaseClient,
  lessonId: string,
): Promise<LessonDetailResponse | null> {
  const { data: lesson, error } = await client
    .from("lesson")
    .select("id, title, estimated_minutes, lesson_block (id, block_type, sort_order, content)")
    .eq("id", lessonId)
    .maybeSingle<RawLessonDetail>();

  if (error) {
    throw new Error(`getLessonById thất bại lessonId="${lessonId}": ${error.message}`);
  }
  if (!lesson) {
    return null; // không tồn tại hoặc bị RLS chặn (draft/archived)
  }

  const sortedBlocks = [...lesson.lesson_block].sort(
    (a, b) => a.sort_order - b.sort_order,
  );

  const blocks = await Promise.all(
    sortedBlocks.map(async (b) => {
      const sanitized = sanitizeBlockContent(b.block_type, b.content);

      // mục 5.1 — mini_quiz.content trả về cả questionId lẫn options (id +
      // content, không is_correct) để FE render trực tiếp, không cần round-trip
      // riêng chỉ để lấy đáp án hiển thị. Mở rộng thêm questionType/difficulty/
      // text so với ví dụ JSON gốc — ví dụ đó không có field nào chứa đề bài,
      // rõ ràng là thiếu sót (mini_quiz không hiển thị được nếu không có đề),
      // không phải chủ ý phải theo đúng chữ.
      if (b.block_type === "mini_quiz" && typeof sanitized.questionId === "string") {
        const practiceQuestion = await getQuestionForPractice(client, sanitized.questionId);
        if (practiceQuestion) {
          sanitized.questionType = practiceQuestion.questionType;
          sanitized.difficulty = practiceQuestion.difficulty;
          sanitized.text = practiceQuestion.content.text;
          sanitized.options = practiceQuestion.options;
        }
      }

      return {
        id: b.id,
        blockType: b.block_type,
        sortOrder: b.sort_order,
        content: sanitized,
      };
    }),
  );

  return {
    id: lesson.id,
    title: lesson.title,
    estimatedMinutes: lesson.estimated_minutes,
    blocks,
  };
}

// S2-024 fix — POST /api/lessons/:id/progress trước đây upsert thẳng, nếu
// lessonId không tồn tại thì FK constraint reject ở DB → lộ ra như lỗi 500
// thay vì 404. Check tồn tại (và published, qua RLS) trước khi upsert.
export async function lessonExists(
  client: SupabaseClient,
  lessonId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("lesson")
    .select("id")
    .eq("id", lessonId)
    .maybeSingle();

  if (error) {
    throw new Error(`lessonExists thất bại lessonId="${lessonId}": ${error.message}`);
  }

  return data !== null;
}

// Sprint 2 #5 — POST /api/lessons/:id/progress. Upsert theo PK
// (learner_id, lesson_id) — completed_at chỉ set khi status='completed',
// reset về null nếu learner quay lại in_progress (vd mở lại bài đã hoàn thành).
// S2-027 — tạm thời chặn đi lùi trạng thái (vd completed -> in_progress) theo
// yêu cầu, chờ PM chốt chính thức có cho phép "học lại" hay không. Thứ tự
// not_started < in_progress < completed, không cho set về hạng thấp hơn hạng
// hiện tại.
const PROGRESS_STATUS_RANK: Record<LessonProgressStatus, number> = {
  not_started: 0,
  in_progress: 1,
  completed: 2,
};

export class ProgressRegressionError extends Error {
  constructor(
    public readonly currentStatus: LessonProgressStatus,
    public readonly requestedStatus: LessonProgressStatus,
  ) {
    super(
      `Không thể đổi progress từ "${currentStatus}" về "${requestedStatus}" (đi lùi trạng thái).`,
    );
    this.name = "ProgressRegressionError";
  }
}

export async function setLessonProgress(
  client: SupabaseClient,
  learnerId: string,
  lessonId: string,
  status: LessonProgressStatus,
): Promise<{ status: LessonProgressStatus }> {
  const { data: existing, error: fetchError } = await client
    .from("lesson_progress")
    .select("status")
    .eq("learner_id", learnerId)
    .eq("lesson_id", lessonId)
    .maybeSingle<{ status: LessonProgressStatus }>();

  if (fetchError) {
    throw new Error(
      `setLessonProgress đọc trạng thái hiện tại thất bại learnerId="${learnerId}" lessonId="${lessonId}": ${fetchError.message}`,
    );
  }

  if (existing && PROGRESS_STATUS_RANK[status] < PROGRESS_STATUS_RANK[existing.status]) {
    throw new ProgressRegressionError(existing.status, status);
  }

  const { error } = await client.from("lesson_progress").upsert(
    {
      learner_id: learnerId,
      lesson_id: lessonId,
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "learner_id,lesson_id" },
  );

  if (error) {
    throw new Error(
      `setLessonProgress thất bại learnerId="${learnerId}" lessonId="${lessonId}": ${error.message}`,
    );
  }

  return { status };
}
