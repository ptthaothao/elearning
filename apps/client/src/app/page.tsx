import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/auth/logout-button";

// Entry point tối thiểu cho learning loop (Sprint 2) — tìm course thuộc
// program_membership của learner rồi dẫn thẳng vào course overview. MVP chỉ
// có 1 program/course (Toán 12) nên lấy course đầu tiên tìm được là đủ,
// KHÔNG cần trang chọn course. Dashboard/recommendation thật để Sprint 5+.
export default async function Home() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const t = await getTranslations("home");

  let courseId: string | null = null;
  if (user) {
    const { data: membership } = await supabase
      .from("program_membership")
      .select("learning_program(course(id))")
      .eq("learner_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle<{ learning_program: { course: { id: string }[] } }>();

    courseId = membership?.learning_program.course[0]?.id ?? null;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 px-4 py-12 md:px-6">
      <h1 className="font-display text-2xl font-bold text-brand">{t("title")}</h1>

      {courseId ? (
        <Link
          href={`/courses/${courseId}`}
          className="rounded-2xl border-b-4 border-brand-dark bg-brand px-6 py-3 font-display text-base font-bold uppercase tracking-wide text-white"
        >
          {t("continueLearning")}
        </Link>
      ) : (
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="font-sans text-sm text-muted-foreground">{t("noCourseYet")}</p>
          <Link href="/onboarding" className="font-sans text-sm text-brand hover:underline">
            {t("goToOnboarding")}
          </Link>
        </div>
      )}

      <LogoutButton />
    </main>
  );
}
