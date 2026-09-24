import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getQuestionForPractice } from "@study-platform/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { QuestionAnswerCard } from "@/components/practice/question-answer-card";

// Sprint 3 #11 — practice mode: luyện 1 câu hỏi đứng riêng (vào từ
// practice_ref block hoặc link trực tiếp), cùng cấu trúc trang với
// app/lessons/[id]/page.tsx.
export default async function PracticePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const t = await getTranslations("practice");

  if (!user) {
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
        <section className="w-full rounded-xl bg-white p-4 md:p-6">
          <p className="font-sans text-sm text-foreground">{t("notFound")}</p>
        </section>
      </main>
    );
  }

  const question = await getQuestionForPractice(supabase, id);

  if (!question) {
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

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
      <Link href="/" className="font-sans text-sm text-brand hover:underline">
        ← {t("backToHome")}
      </Link>

      <QuestionAnswerCard question={question} />
    </main>
  );
}
