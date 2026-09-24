// Sprint 1 #7 — khung seed script. Đọc file .md/.json dưới content/, validate
// cấu trúc tối thiểu, upsert qua packages/domain (idempotent theo code/slug).
// Domain logic đầy đủ hơn (question, assessment...) sẽ mở rộng ở các sprint sau
// khi bảng tương ứng tồn tại — file này CHƯA xử lý question/assessment.
//
// Chạy: pnpm tsx --env-file=.env scripts/seed-content.ts
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import {
  createServiceClient,
  upsertCourse,
  upsertEducationLevel,
  upsertLearningProgram,
  upsertLesson,
  upsertModule,
  upsertQuestion,
  upsertSkill,
} from "@study-platform/domain";
import {
  lessonBlockTypeSchema,
  questionDifficultySchema,
  questionTypeSchema,
} from "@study-platform/contracts";

const CONTENT_DIR = join(process.cwd(), "content");

const referenceDataSchema = z.object({
  educationLevels: z.array(
    z.object({ code: z.string(), label: z.string(), sortOrder: z.number() }),
  ),
  learningPrograms: z.array(
    z.object({
      educationLevelCode: z.string(),
      code: z.string(),
      name: z.string(),
    }),
  ),
});

const courseFileSchema = z.object({
  learningProgramCode: z.string(),
  code: z.string(),
  name: z.string(),
  displayLabel: z.string().nullable().optional(),
  sortOrder: z.number().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  modules: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      sortOrder: z.number().optional(),
    }),
  ),
});

const lessonFrontmatterSchema = z.object({
  moduleCode: z.string(),
  slug: z.string(),
  title: z.string(),
  estimatedMinutes: z.number().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  sortOrder: z.number().optional(),
  blocks: z
    .array(
      z.object({
        blockType: lessonBlockTypeSchema,
        sortOrder: z.number(),
        content: z.record(z.unknown()),
      }),
    )
    .optional(),
});

// Sprint 3 — seed nhỏ cho skill/question, đủ để demo/verify practice mode +
// mastery end-to-end (KHÔNG phải nội dung thật đầy đủ, xem Sprint 6 §7 #2).
// File không bắt buộc phải tồn tại — course chưa có question bank thì bỏ qua.
const questionsFileSchema = z.object({
  skills: z.array(z.object({ code: z.string(), name: z.string() })),
  questions: z.array(
    z.object({
      id: z.string().uuid().optional(),
      source: z.string(),
      questionType: questionTypeSchema,
      difficulty: questionDifficultySchema,
      status: z.enum(["draft", "published", "archived"]).optional(),
      content: z.record(z.unknown()),
      explanation: z.record(z.unknown()).nullable().optional(),
      skills: z.array(z.object({ code: z.string(), weight: z.number() })),
      options: z.array(
        z.object({
          content: z.record(z.unknown()),
          isCorrect: z.boolean(),
          sortOrder: z.number(),
        }),
      ),
    }),
  ),
});

async function seedQuestions(
  client: ReturnType<typeof createServiceClient>,
  courseCode: string,
  courseDir: string,
) {
  let raw: string;
  try {
    raw = readFileSync(join(CONTENT_DIR, courseDir, "questions.json"), "utf-8");
  } catch {
    return; // course chưa có question bank — bỏ qua, không phải lỗi
  }

  const data = questionsFileSchema.parse(JSON.parse(raw));

  for (const skill of data.skills) {
    await upsertSkill(client, { courseCode, code: skill.code, name: skill.name });
    console.log(`  ✓ skill ${skill.code}`);
  }

  for (const question of data.questions) {
    await upsertQuestion(client, { courseCode, ...question });
    console.log(`  ✓ question ${question.source}`);
  }
}

async function seedReferenceData(client: ReturnType<typeof createServiceClient>) {
  const raw = JSON.parse(
    readFileSync(join(CONTENT_DIR, "reference-data.json"), "utf-8"),
  );
  const data = referenceDataSchema.parse(raw);

  for (const level of data.educationLevels) {
    await upsertEducationLevel(client, level);
    console.log(`✓ education_level ${level.code}`);
  }
  for (const program of data.learningPrograms) {
    await upsertLearningProgram(client, program);
    console.log(`✓ learning_program ${program.code}`);
  }
}

async function seedCourse(
  client: ReturnType<typeof createServiceClient>,
  courseDir: string,
) {
  const raw = JSON.parse(
    readFileSync(join(CONTENT_DIR, courseDir, "course.json"), "utf-8"),
  );
  const course = courseFileSchema.parse(raw);

  await upsertCourse(client, {
    learningProgramCode: course.learningProgramCode,
    code: course.code,
    name: course.name,
    displayLabel: course.displayLabel,
    sortOrder: course.sortOrder,
    status: course.status,
  });
  console.log(`✓ course ${course.code}`);

  for (const mod of course.modules) {
    await upsertModule(client, {
      courseCode: course.code,
      code: mod.code,
      name: mod.name,
      sortOrder: mod.sortOrder,
    });
    console.log(`  ✓ module ${mod.code}`);
  }

  const lessonsDir = join(CONTENT_DIR, courseDir, "lessons");
  let lessonFiles: string[] = [];
  try {
    lessonFiles = readdirSync(lessonsDir).filter((f) => f.endsWith(".md"));
  } catch {
    return; // course chưa có lesson nào — bỏ qua, không phải lỗi
  }

  for (const file of lessonFiles) {
    const raw = readFileSync(join(lessonsDir, file), "utf-8");
    const { data: frontmatter } = matter(raw);
    const lesson = lessonFrontmatterSchema.parse(frontmatter);

    await upsertLesson(client, {
      courseCode: course.code,
      moduleCode: lesson.moduleCode,
      slug: lesson.slug,
      title: lesson.title,
      estimatedMinutes: lesson.estimatedMinutes,
      status: lesson.status,
      sortOrder: lesson.sortOrder,
      blocks: lesson.blocks,
    });
    console.log(`  ✓ lesson ${lesson.slug} (${file})`);
  }

  await seedQuestions(client, course.code, courseDir);
}

async function main() {
  const client = createServiceClient();

  await seedReferenceData(client);

  const entries = readdirSync(CONTENT_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    await seedCourse(client, entry.name);
  }

  console.log("Seed hoàn tất.");
}

main().catch((err) => {
  console.error("Seed thất bại:", err);
  process.exit(1);
});
