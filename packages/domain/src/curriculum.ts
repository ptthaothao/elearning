import type { SupabaseClient } from "@supabase/supabase-js";
import type { LessonBlockType } from "@study-platform/contracts";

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
