import Link from "next/link";
import { unstable_cache } from "next/cache";
import { getTranslations } from "next-intl/server";
import {
  attachProgressToCourseContent,
  createServiceClient,
  getLessonProgressMap,
  getPublishedCourseContent,
  isLearnerInProgram,
} from "@study-platform/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CourseTree } from "@/components/course/course-tree";

// Sprint 2 #7 + mục 8 #12 system-design — course/module/lesson published là
// nội dung giống nhau cho mọi learner THUỘC ĐÚNG PROGRAM, cache ở tầng fetch
// (KHÔNG cache page) bằng service client (bypass RLS, an toàn vì
// getPublishedCourseContent tự lọc status='published' trong query, không dựa
// vào RLS). Vì bypass RLS nên program_membership KHÔNG được lọc trong hàm
// cached này (S2-008) — phải tự check riêng, live, sau khi lấy content từ
// cache (xem isLearnerInProgram bên dưới). lesson_progress cũng luôn đọc
// live, ghép vào sau khi lấy từ cache.
const getCachedCourseContent = unstable_cache(
  async (courseId: string) => getPublishedCourseContent(createServiceClient(), courseId),
  ["course-content"],
  { revalidate: 300 },
);

export default async function CoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations("course");

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const content = await getCachedCourseContent(id);

  // S2-008 fix — getCachedCourseContent bypass RLS (service client), nên
  // program_membership phải tự check ở đây, live, không qua cache.
  const hasAccess =
    content && user ? await isLearnerInProgram(supabase, user.id, content.learningProgramId) : false;

  if (!content || !user || !hasAccess) {
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
        <section className="w-full rounded-xl bg-white p-4 md:p-6">
          <p className="font-sans text-sm text-foreground">{t("notFound")}</p>
        </section>
      </main>
    );
  }

  const lessonIds = content.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const progressByLessonId = await getLessonProgressMap(supabase, user.id, lessonIds);
  const course = attachProgressToCourseContent(content, progressByLessonId);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
      <Link href="/" className="font-sans text-sm text-brand hover:underline">
        ←
      </Link>

      <div>
        <h1 className="font-display text-2xl font-bold text-brand">
          {course.displayLabel ?? course.name}
        </h1>
      </div>

      {course.modules.length === 0 ? (
        <section className="w-full rounded-xl bg-white p-4 md:p-6">
          <p className="font-sans text-sm text-foreground">{t("emptyState")}</p>
        </section>
      ) : (
        <CourseTree course={course} />
      )}
    </main>
  );
}
