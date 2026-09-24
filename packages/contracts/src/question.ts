import { z } from "zod";
import { uuidSchema } from "./common";

// system-design.md mục 2.4 — Question Bank

export const questionTypeSchema = z.enum([
  "single_choice",
  "multi_choice",
  "numeric",
  "essay",
]);
export type QuestionType = z.infer<typeof questionTypeSchema>;

export const questionDifficultySchema = z.enum(["easy", "medium", "hard"]);
export type QuestionDifficulty = z.infer<typeof questionDifficultySchema>;

// mục 5.1/5.2 — option "để làm bài", KHÔNG BAO GIỜ có isCorrect
export const questionOptionForPracticeSchema = z.object({
  id: uuidSchema,
  content: z.record(z.unknown()),
});
export type QuestionOptionForPractice = z.infer<
  typeof questionOptionForPracticeSchema
>;

// Sprint 3 #6 — question.getQuestionForPractice() response
export const questionForPracticeSchema = z.object({
  id: uuidSchema,
  questionType: questionTypeSchema,
  difficulty: questionDifficultySchema,
  content: z.record(z.unknown()),
  options: z.array(questionOptionForPracticeSchema),
});
export type QuestionForPractice = z.infer<typeof questionForPracticeSchema>;

// mục 5.2 — POST /api/questions/:id/attempt request
export const questionAttemptRequestSchema = z.object({
  selectedOptionIds: z.array(uuidSchema).min(1),
  timeSpentSeconds: z.number().int().nonnegative().optional(),
});
export type QuestionAttemptRequest = z.infer<
  typeof questionAttemptRequestSchema
>;

// mục 5.4 — nhãn mastery, tính ở service layer, không phải cột DB
export const masteryLabelSchema = z.enum([
  "weak",
  "developing",
  "strong",
  "insufficient_data",
]);
export type MasteryLabel = z.infer<typeof masteryLabelSchema>;

export const masteryUpdateSchema = z.object({
  skillId: uuidSchema,
  skillName: z.string(),
  masteryScore: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
});
export type MasteryUpdate = z.infer<typeof masteryUpdateSchema>;

// mục 5.2 — POST /api/questions/:id/attempt response
export const questionAttemptResponseSchema = z.object({
  isCorrect: z.boolean(),
  correctOptionIds: z.array(uuidSchema),
  explanation: z.record(z.unknown()).nullable(),
  updatedMastery: z.array(masteryUpdateSchema),
});
export type QuestionAttemptResponse = z.infer<
  typeof questionAttemptResponseSchema
>;
