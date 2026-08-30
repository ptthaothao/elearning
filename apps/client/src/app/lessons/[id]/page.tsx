import "katex/dist/katex.min.css";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getLessonById, getLessonProgressMap } from "@study-platform/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LessonReader } from "@/components/lesson/lesson-reader";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const t = await getTranslations("lesson");
  const tCourse = await getTranslations("course");

  if (!user) {
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
        <section className="w-full rounded-xl bg-white p-4 md:p-6">
          <p className="font-sans text-sm text-foreground">{t("notFound")}</p>
        </section>
      </main>
    );
  }

  const lesson = await getLessonById(supabase, id);

  if (!lesson) {
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
        <section className="w-full rounded-xl bg-white p-4 md:p-6">
          <p className="font-sans text-sm text-foreground">{t("notFound")}</p>
          <Link href="/" className="font-sans text-sm text-brand hover:underline">
            {t("backToHome")}
          </Link>
        </section>
      </main>
    );
  }

  const progressByLessonId = await getLessonProgressMap(supabase, user.id, [lesson.id]);
  const initialCompleted = progressByLessonId[lesson.id] === "completed";

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
      <Link href="/" className="font-sans text-sm text-brand hover:underline">
        ← {t("backToHome")}
      </Link>

      <section className="w-full rounded-xl bg-white p-4 md:p-6">
        <h1 className="font-display text-2xl font-bold text-brand">{lesson.title}</h1>
        {lesson.estimatedMinutes !== null && (
          <p className="mt-1 font-sans text-xs text-muted-foreground">
            {tCourse("minutesLabel", { minutes: lesson.estimatedMinutes })}
          </p>
        )}

        <div className="mt-6">
          <LessonReader lesson={lesson} initialCompleted={initialCompleted} />
        </div>
      </section>
    </main>
  );
}
