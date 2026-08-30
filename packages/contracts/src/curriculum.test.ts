import { describe, expect, it } from "vitest";
import { courseSchema, lessonSchema, lessonBlockSchema } from "./curriculum.js";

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
