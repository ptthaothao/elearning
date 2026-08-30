import { z } from "zod";

// Convention dùng xuyên suốt packages/contracts cho mọi entity:
// - id / foreign key: uuidSchema
// - cột timestamptz: timestampSchema (ISO string qua JSON, không phải Date object)
export const uuidSchema = z.string().uuid();
export const timestampSchema = z.string().datetime();

export const contentStatusSchema = z.enum(["draft", "published", "archived"]);
export type ContentStatus = z.infer<typeof contentStatusSchema>;
