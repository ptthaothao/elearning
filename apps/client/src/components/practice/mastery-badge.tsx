import { useTranslations } from "next-intl";
import { getMasteryLabel } from "@study-platform/domain";
import type { MasteryUpdate } from "@study-platform/contracts";
import { cn } from "@/lib/utils";

// Sprint 3 #12 — mastery display component: hiển thị label weak/developing/
// strong/insufficient_data (ngưỡng mục 5.4) cho mastery vừa cập nhật sau khi
// nộp 1 câu (practice mode / mini_quiz), KHÔNG phải dashboard mastery đầy đủ
// (đó là Sprint 5a #8).
const LABEL_STYLE: Record<ReturnType<typeof getMasteryLabel>, string> = {
  weak: "bg-destructive/10 text-destructive",
  developing: "bg-amber-500/10 text-amber-600",
  strong: "bg-emerald-500/10 text-emerald-600",
  insufficient_data: "bg-muted text-muted-foreground",
};

interface MasteryBadgeProps {
  mastery: MasteryUpdate;
}

export function MasteryBadge({ mastery }: MasteryBadgeProps) {
  const t = useTranslations("practice.masteryLabel");
  const label = getMasteryLabel(mastery.masteryScore, mastery.confidence);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-sans text-xs font-medium",
        LABEL_STYLE[label],
      )}
    >
      <span>{mastery.skillName}</span>
      <span aria-hidden="true">·</span>
      <span>{t(label)}</span>
    </span>
  );
}
