import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getLessonById } from "./curriculum";

// S2-058 — regression bắt buộc: field đáp án (correctOptionId/is_correct/
// answer_key/isCorrect/explanation...) tuyệt đối không được lộ ra khỏi
// getLessonById(), cho DÙ content trong DB có chứa các field này (vd Sprint 3
// thêm question bank thật và ai đó đặt tên field kiểu này — xem S2-011/012 ở
// docs/qa/test-results/sprint-2-content-lesson-reader.md). Test này mô phỏng
// đúng tình huống đã xác nhận rò rỉ sống trước khi có allowlist (lần 3 fix).
// Chạy trong CI qua `pnpm turbo run test` mỗi khi curriculum.ts đổi.

const FORBIDDEN_SUBSTRINGS = [
  "correctOptionId",
  "correct_option_id",
  "is_correct",
  "isCorrect",
  "answer_key",
  "answerKey",
  "explanation",
];

interface RawLessonBlockFixture {
  id: string;
  block_type: string;
  sort_order: number;
  content: Record<string, unknown>;
}

function createFakeClient(lessonBlocks: RawLessonBlockFixture[]): SupabaseClient {
  const lesson = {
    id: "lesson-1",
    title: "Fixture lesson",
    estimated_minutes: 10,
    lesson_block: lessonBlocks,
  };

  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: lesson, error: null }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

describe("getLessonById — S2-058 regression: không lộ field đáp án", () => {
  it("strip hết field cấm khỏi block mini_quiz dù DB có chứa (đúng shape Sprint 3 sẽ tự nhiên dùng)", async () => {
    const client = createFakeClient([
      {
        id: "block-1",
        block_type: "mini_quiz",
        sort_order: 1,
        content: {
          question: "1 + 1 = ?",
          options: [
            { id: "opt1", text: "2", isCorrect: true, correctOptionId: "opt1" },
            { id: "opt2", text: "3" },
          ],
          correctOptionId: "opt1",
          correct_option_id: "opt1",
          answer_key: "opt1",
          explanation: "vì 1+1=2",
        },
      },
    ]);

    const lesson = await getLessonById(client, "lesson-1");
    const raw = JSON.stringify(lesson);

    for (const forbidden of FORBIDDEN_SUBSTRINGS) {
      expect(raw).not.toContain(forbidden);
    }
  });

  it("strip hết field cấm khỏi block practice_ref dù DB lỡ chứa nội dung câu hỏi thật", async () => {
    const client = createFakeClient([
      {
        id: "block-1",
        block_type: "practice_ref",
        sort_order: 1,
        content: {
          questionId: "q-1",
          questionText: "Câu hỏi thật không nên lộ",
          correctOptionId: "opt1",
          explanation: "giải thích đáp án",
        },
      },
    ]);

    const lesson = await getLessonById(client, "lesson-1");
    const raw = JSON.stringify(lesson);

    for (const forbidden of FORBIDDEN_SUBSTRINGS) {
      expect(raw).not.toContain(forbidden);
    }
    // questionId là field hợp lệ duy nhất cho practice_ref — phải còn đó
    expect(raw).toContain("q-1");
    // nhưng nội dung câu hỏi thật (không nằm trong allowlist) phải bị strip
    expect(raw).not.toContain("questionText");
  });

  it("block_type lạ (dữ liệu seed lỗi) bị strip toàn bộ content, không throw/crash", async () => {
    const client = createFakeClient([
      {
        id: "block-1",
        block_type: "unknown_type",
        sort_order: 1,
        content: { correctOptionId: "opt1", anything: "else" },
      },
    ]);

    const lesson = await getLessonById(client, "lesson-1");
    expect(lesson?.blocks[0].content).toEqual({});
  });

  it("mọi block_type hợp lệ khác (theory/example/note/demo/formula) chỉ trả field trong allowlist", async () => {
    const client = createFakeClient([
      { id: "b1", block_type: "theory", sort_order: 1, content: { text: "a", correctOptionId: "x" } },
      { id: "b2", block_type: "example", sort_order: 2, content: { text: "b", is_correct: true } },
      { id: "b3", block_type: "note", sort_order: 3, content: { text: "c", answer_key: "x" } },
      { id: "b4", block_type: "demo", sort_order: 4, content: { text: "d", mediaUrl: "https://x/y.mp4", explanation: "x" } },
      { id: "b5", block_type: "formula", sort_order: 5, content: { latex: "x^2", correct_option_id: "x" } },
    ]);

    const lesson = await getLessonById(client, "lesson-1");
    const raw = JSON.stringify(lesson);

    for (const forbidden of FORBIDDEN_SUBSTRINGS) {
      expect(raw).not.toContain(forbidden);
    }
    expect(lesson?.blocks[3].content).toEqual({
      text: "d",
      mediaUrl: "https://x/y.mp4",
    });
  });
});
