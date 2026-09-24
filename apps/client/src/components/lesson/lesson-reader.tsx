"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { LessonDetailResponse } from "@study-platform/contracts";
import { Button } from "@/components/ui/button";
import { TheoryBlock } from "./blocks/theory-block";
import { ExampleBlock } from "./blocks/example-block";
import { NoteBlock } from "./blocks/note-block";
import { FormulaBlock } from "./blocks/formula-block";
import { DemoBlock } from "./blocks/demo-block";
import { MiniQuizBlock } from "./blocks/mini-quiz-block";
import { PracticeRefBlock } from "./blocks/practice-ref-block";

interface LessonReaderProps {
  lesson: LessonDetailResponse;
  initialCompleted: boolean;
}

// Sprint 2 #11 — progress tracking: gọi POST /progress với in_progress ngay
// khi mở bài (best-effort, không chặn UI nếu lỗi mạng), và completed khi
// learner bấm nút xác nhận cuối bài. Không dùng IntersectionObserver để dò
// "cuộn hết trang" — không đáng tin cậy (bài dài/ngắn khác nhau, dễ false
// positive) và khó test hơn hẳn 1 nút bấm tường minh.
export function LessonReader({ lesson, initialCompleted }: LessonReaderProps) {
  const t = useTranslations("lesson");
  const [isCompleted, setIsCompleted] = useState(initialCompleted);
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (initialCompleted) return;
    fetch(`/api/lessons/${lesson.id}/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "in_progress" }),
    }).catch(() => {
      // best-effort — không có nút "thử lại" cho lần ghi in_progress tự động
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy 1 lần khi mount
  }, []);

  // Bug đã fix — trước đây chỉ xử lý nhánh thành công (res.ok), mọi lỗi
  // (401/404/409/500, hay cả network error khiến fetch throw) đều bị bỏ qua
  // im lặng: nút quay về trạng thái ban đầu như chưa có gì xảy ra, không có
  // cách nào biết vì sao. Giờ luôn báo lỗi rõ ràng khi thất bại.
  async function handleMarkComplete() {
    setIsSaving(true);
    setHasError(false);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (res.ok) {
        setIsCompleted(true);
      } else {
        setHasError(true);
      }
    } catch {
      setHasError(true);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        {lesson.blocks.map((block) => (
          <div key={block.id}>{renderBlock(block)}</div>
        ))}
      </div>

      <div className="flex flex-col items-start gap-2">
        <Button onClick={handleMarkComplete} disabled={isCompleted || isSaving} size="lg">
          {isCompleted
            ? t("completedLabel")
            : isSaving
              ? t("savingProgress")
              : t("markComplete")}
        </Button>
        {hasError && (
          <p className="font-sans text-sm text-destructive">{t("markCompleteFailed")}</p>
        )}
      </div>
    </div>
  );
}

function renderBlock(block: LessonDetailResponse["blocks"][number]) {
  switch (block.blockType) {
    case "theory":
      return <TheoryBlock content={block.content} />;
    case "example":
      return <ExampleBlock content={block.content} />;
    case "note":
      return <NoteBlock content={block.content} />;
    case "formula":
      return <FormulaBlock content={block.content} />;
    case "demo":
      return <DemoBlock content={block.content} />;
    case "mini_quiz":
      return <MiniQuizBlock content={block.content} />;
    case "practice_ref":
      return <PracticeRefBlock content={block.content} />;
  }
}
