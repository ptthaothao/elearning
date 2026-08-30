import { z } from "zod";
import { timestampSchema, uuidSchema } from "./common.js";

// system-design.md mục 2.1 — Identity & Education Context

export const educationLevelSchema = z.object({
  id: uuidSchema,
  code: z.string(),
  label: z.string(),
  sortOrder: z.number().int(),
  createdAt: timestampSchema,
});
export type EducationLevel = z.infer<typeof educationLevelSchema>;

export const learningProgramSchema = z.object({
  id: uuidSchema,
  educationLevelId: uuidSchema,
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(), // cột `description text` không NOT NULL
  createdAt: timestampSchema,
});
export type LearningProgram = z.infer<typeof learningProgramSchema>;

export const learnerProfileSchema = z.object({
  id: uuidSchema, // = auth.users(id)
  displayName: z.string(),
  educationLevelId: uuidSchema.nullable(), // cột không NOT NULL
  onboardingCompletedAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type LearnerProfile = z.infer<typeof learnerProfileSchema>;

export const programMembershipSchema = z.object({
  id: uuidSchema,
  learnerId: uuidSchema,
  learningProgramId: uuidSchema,
  joinedAt: timestampSchema,
  isActive: z.boolean(),
});
export type ProgramMembership = z.infer<typeof programMembershipSchema>;
