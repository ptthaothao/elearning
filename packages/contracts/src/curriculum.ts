import { z } from "zod";
import { contentStatusSchema, timestampSchema, uuidSchema } from "./common.js";

// system-design.md mục 2.2 — Curriculum
// LƯU Ý: đây là schema entity theo DB, KHÔNG PHẢI response DTO của
// GET /api/courses/:id (course→module→lesson tree). Response tree đó chỉ
// được định hình ở Sprint 2 #3 khi có API thật — chưa có ví dụ JSON nào ở
// Sprint 1 để bám theo, cố định hình bây giờ dễ đoán sai.

export const courseSchema = z.object({
  id: uuidSchema,
  learningProgramId: uuidSchema,
  code: z.string(),
  name: z.string(),
  displayLabel: z.string().nullable(), // cột `display_label text` không NOT NULL
  sortOrder: z.number().int(),
  status: contentStatusSchema,
});
export type Course = z.infer<typeof courseSchema>;

export const moduleSchema = z.object({
  id: uuidSchema,
  courseId: uuidSchema,
  code: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
});
export type Module = z.infer<typeof moduleSchema>;

export const lessonSchema = z.object({
  id: uuidSchema,
  moduleId: uuidSchema,
  slug: z.string(),
  title: z.string(),
  estimatedMinutes: z.number().int().nullable(), // `int default 10`, cột không NOT NULL
  status: contentStatusSchema,
  sortOrder: z.number().int(),
});
export type Lesson = z.infer<typeof lessonSchema>;

export const lessonBlockTypeSchema = z.enum([
  "theory",
  "example",
  "formula",
  "note",
  "demo",
  "mini_quiz",
  "practice_ref",
]);
export type LessonBlockType = z.infer<typeof lessonBlockTypeSchema>;

export const lessonBlockSchema = z.object({
  id: uuidSchema,
  lessonId: uuidSchema,
  blockType: lessonBlockTypeSchema,
  sortOrder: z.number().int(),
  // Shape của `content` phụ thuộc `blockType` — chưa định hình union chi
  // tiết ở Sprint 1, sẽ tách theo từng blockType khi implement lesson
  // reader (Sprint 2 #8).
  content: z.record(z.unknown()),
});
export type LessonBlock = z.infer<typeof lessonBlockSchema>;
