import { z } from "zod";
import { contentStatusSchema, timestampSchema, uuidSchema } from "./common";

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

// Sprint 2 — mục 2.6 (phần lesson_progress)
export const lessonProgressStatusSchema = z.enum([
  "not_started",
  "in_progress",
  "completed",
]);
export type LessonProgressStatus = z.infer<typeof lessonProgressStatusSchema>;

// Sprint 2 #3 — GET /api/courses/:id response (course → module → lesson,
// KHÔNG có trong mục 5 system-design, tự thiết kế theo pattern chung của
// education-levels route). progressStatus null khi learner chưa có row
// lesson_progress cho lesson đó (tương đương not_started).
export const courseTreeLessonSchema = z.object({
  id: uuidSchema,
  slug: z.string(),
  title: z.string(),
  estimatedMinutes: z.number().int().nullable(),
  sortOrder: z.number().int(),
  progressStatus: lessonProgressStatusSchema,
});
export type CourseTreeLesson = z.infer<typeof courseTreeLessonSchema>;

export const courseTreeModuleSchema = z.object({
  id: uuidSchema,
  code: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  lessons: z.array(courseTreeLessonSchema),
});
export type CourseTreeModule = z.infer<typeof courseTreeModuleSchema>;

export const courseTreeResponseSchema = z.object({
  id: uuidSchema,
  code: z.string(),
  name: z.string(),
  displayLabel: z.string().nullable(),
  modules: z.array(courseTreeModuleSchema),
});
export type CourseTreeResponse = z.infer<typeof courseTreeResponseSchema>;

// Sprint 2 #4 — mục 5.1 GET /api/lessons/:id (ẩn is_correct trước khi làm
// bài — không áp dụng field nào ở response này cho tới khi mini_quiz gắn
// question thật ở Sprint 3, nhưng discipline DTO-map đã có sẵn từ bây giờ).
export const lessonDetailBlockSchema = z.object({
  id: uuidSchema,
  blockType: lessonBlockTypeSchema,
  sortOrder: z.number().int(),
  content: z.record(z.unknown()),
});
export type LessonDetailBlock = z.infer<typeof lessonDetailBlockSchema>;

export const lessonDetailResponseSchema = z.object({
  id: uuidSchema,
  title: z.string(),
  estimatedMinutes: z.number().int().nullable(),
  blocks: z.array(lessonDetailBlockSchema),
});
export type LessonDetailResponse = z.infer<typeof lessonDetailResponseSchema>;

// Sprint 2 #5 — POST /api/lessons/:id/progress request body
export const lessonProgressUpdateRequestSchema = z.object({
  status: lessonProgressStatusSchema,
});
export type LessonProgressUpdateRequest = z.infer<
  typeof lessonProgressUpdateRequestSchema
>;
