import { describe, expect, it } from "vitest";
import {
  courseSchema,
  lessonSchema,
  lessonBlockSchema,
  courseTreeResponseSchema,
  lessonDetailResponseSchema,
  lessonProgressUpdateRequestSchema,
} from "./curriculum";

describe("courseSchema", () => {
  it("accepts displayLabel = null (cột display_label không NOT NULL)", () => {
    const result = courseSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      learningProgramId: "22222222-2222-2222-2222-222222222222",
      code: "toan-12",
      name: "Toán 12",
      displayLabel: null,
      sortOrder: 1,
      status: "draft",
    });
    expect(result.success).toBe(true);
  });

  it("rejects status ngoài enum draft/published/archived", () => {
    const result = courseSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      learningProgramId: "22222222-2222-2222-2222-222222222222",
      code: "toan-12",
      name: "Toán 12",
      displayLabel: null,
      sortOrder: 1,
      status: "not-a-real-status",
    });
    expect(result.success).toBe(false);
  });
});

describe("lessonSchema", () => {
  it("accepts estimatedMinutes = null (cột không NOT NULL dù có default 10)", () => {
    const result = lessonSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      moduleId: "22222222-2222-2222-2222-222222222222",
      slug: "logarit-va-tinh-chat",
      title: "Logarit và tính chất",
      estimatedMinutes: null,
      status: "draft",
      sortOrder: 1,
    });
    expect(result.success).toBe(true);
  });
});

describe("lessonBlockSchema", () => {
  it("rejects blockType không nằm trong 7 giá trị DB constraint", () => {
    const result = lessonBlockSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      lessonId: "22222222-2222-2222-2222-222222222222",
      blockType: "video", // không có trong check constraint
      sortOrder: 1,
      content: {},
    });
    expect(result.success).toBe(false);
  });
});

describe("courseTreeResponseSchema", () => {
  it("accepts course tree lồng module → lesson kèm progressStatus", () => {
    const result = courseTreeResponseSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      code: "toan-12",
      name: "Toán 12",
      displayLabel: null,
      modules: [
        {
          id: "22222222-2222-2222-2222-222222222222",
          code: "mu-logarit",
          name: "Mũ và Logarit",
          sortOrder: 1,
          lessons: [
            {
              id: "33333333-3333-3333-3333-333333333333",
              slug: "logarit-va-tinh-chat",
              title: "Logarit và tính chất",
              estimatedMinutes: 12,
              sortOrder: 1,
              progressStatus: "not_started",
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects progressStatus ngoài enum not_started/in_progress/completed", () => {
    const result = courseTreeResponseSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      code: "toan-12",
      name: "Toán 12",
      displayLabel: null,
      modules: [
        {
          id: "22222222-2222-2222-2222-222222222222",
          code: "mu-logarit",
          name: "Mũ và Logarit",
          sortOrder: 1,
          lessons: [
            {
              id: "33333333-3333-3333-3333-333333333333",
              slug: "logarit-va-tinh-chat",
              title: "Logarit và tính chất",
              estimatedMinutes: 12,
              sortOrder: 1,
              progressStatus: "done", // không hợp lệ
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("lessonDetailResponseSchema", () => {
  it("chấp nhận blocks với content tự do theo từng blockType", () => {
    const result = lessonDetailResponseSchema.safeParse({
      id: "11111111-1111-1111-1111-111111111111",
      title: "Logarit và tính chất",
      estimatedMinutes: 12,
      blocks: [
        {
          id: "22222222-2222-2222-2222-222222222222",
          blockType: "formula",
          sortOrder: 1,
          content: { latex: "\\log_a(xy) = \\log_a x + \\log_a y" },
        },
      ],
    });
    expect(result.success).toBe(true);
  });
});

describe("lessonProgressUpdateRequestSchema", () => {
  it("rejects status ngoài 3 giá trị enum", () => {
    const result = lessonProgressUpdateRequestSchema.safeParse({
      status: "finished",
    });
    expect(result.success).toBe(false);
  });
});
