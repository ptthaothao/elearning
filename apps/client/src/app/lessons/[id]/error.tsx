"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

// S2-036 — cùng lý do với courses/[id]/error.tsx.
interface LessonErrorProps {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}

export default function LessonError({ retry }: LessonErrorProps) {
  const t = useTranslations("lesson");
  const tCourse = useTranslations("course");

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-12 md:px-6">
      <section className="flex w-full flex-col items-start gap-4 rounded-xl bg-white p-4 md:p-6">
        <p className="font-sans text-sm text-foreground">{t("loadError")}</p>
        <Button onClick={() => retry()}>{tCourse("retry")}</Button>
      </section>
    </main>
  );
}
