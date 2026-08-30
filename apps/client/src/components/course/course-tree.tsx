import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { CourseTreeResponse } from "@study-platform/contracts";
import { cn } from "@/lib/utils";

interface CourseTreeProps {
  course: CourseTreeResponse;
}

const PROGRESS_BADGE_CLASS: Record<string, string> = {
  not_started: "bg-muted text-muted-foreground",
  in_progress: "bg-brand/10 text-brand",
  completed: "bg-brand text-white",
};

// Server Component thuần (không interactive) — dùng getTranslations (async)
// thay vì useTranslations, giống pattern reset-password/page.tsx, không
// cần "use client".
export async function CourseTree({ course }: CourseTreeProps) {
  const t = await getTranslations("course");

  return (
    <div className="flex flex-col gap-8">
      {course.modules.map((module) => (
        <section key={module.id} className="flex flex-col gap-4">
          <h2 className="font-display text-lg font-bold text-foreground">{module.name}</h2>
          <div className="flex flex-col gap-2">
            {module.lessons.map((lesson) => (
              <Link
                key={lesson.id}
                href={`/lessons/${lesson.id}`}
                className="flex w-full items-center justify-between gap-4 rounded-xl bg-white p-4 shadow-[0_1px_0_0_rgba(0,0,0,0.06)] transition-colors hover:bg-muted/40"
              >
                <div className="flex flex-col gap-1">
                  <span className="font-sans text-sm font-semibold text-foreground">
                    {lesson.title}
                  </span>
                  {lesson.estimatedMinutes !== null && (
                    <span className="font-sans text-xs text-muted-foreground">
                      {t("minutesLabel", { minutes: lesson.estimatedMinutes })}
                    </span>
                  )}
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 font-sans text-xs font-medium",
                    PROGRESS_BADGE_CLASS[lesson.progressStatus],
                  )}
                >
                  {t(`progress.${lesson.progressStatus}`)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
