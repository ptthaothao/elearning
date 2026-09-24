import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";

interface PracticeRefBlockProps {
  content: Record<string, unknown>;
}

// Sprint 3 #11 — practice_ref trỏ tới 1 question trong ngân hàng câu hỏi qua
// questionId (mục 5.1), mở ở trang practice mode riêng thay vì nhúng trực
// tiếp trong lesson reader (khác mini_quiz — practice_ref là "luyện thêm",
// không phải quiz nhanh trong bài học).
export function PracticeRefBlock({ content }: PracticeRefBlockProps) {
  const t = useTranslations("lesson.blocks");
  const questionId = typeof content.questionId === "string" ? content.questionId : null;

  if (!questionId) {
    return null;
  }

  return (
    <div className="rounded-xl border-2 border-brand/20 bg-brand/5 p-4">
      <Link href={`/practice/${questionId}`} className={buttonVariants({ variant: "outline" })}>
        {t("practiceRefLink")}
      </Link>
    </div>
  );
}
