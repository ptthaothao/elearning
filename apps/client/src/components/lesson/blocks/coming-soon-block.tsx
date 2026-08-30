import { useTranslations } from "next-intl";

// Sprint 2 #10 — placeholder cho mini_quiz/practice_ref: UI đặt chỗ, KHÔNG
// gọi API attempt thật (question bank chưa tồn tại tới Sprint 3).
export function ComingSoonBlock() {
  const t = useTranslations("lesson.blocks");
  return (
    <div className="rounded-xl border-2 border-dashed border-border bg-muted/40 p-4 text-center">
      <p className="font-sans text-sm text-muted-foreground">{t("comingSoon")}</p>
    </div>
  );
}
