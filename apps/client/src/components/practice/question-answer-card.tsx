"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  QuestionAttemptResponse,
  QuestionForPractice,
} from "@study-platform/contracts";
import { Button } from "@/components/ui/button";
import { MasteryBadge } from "./mastery-badge";
import { cn } from "@/lib/utils";

// Sprint 3 #11/#13 — logic dùng chung giữa mini-quiz-block (nhúng trong bài
// học) và practice mode (/practice/[id]): chọn đáp án, submit, hiển thị
// đúng/sai + giải thích + mastery cập nhật. question_type single_choice dùng
// radio (chọn 1), multi_choice dùng checkbox (chọn nhiều) — khớp cách RPC
// apply_question_attempt() so sánh TẬP selected_option_ids.
interface QuestionOptionContent {
  text?: string;
}

interface QuestionAnswerCardProps {
  question: QuestionForPractice;
}

export function QuestionAnswerCard({ question }: QuestionAnswerCardProps) {
  const t = useTranslations("practice");
  const isMultiple = question.questionType === "multi_choice";
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<QuestionAttemptResponse | null>(null);
  const [hasError, setHasError] = useState(false);
  const [startedAt] = useState(() => Date.now());
  // Guard đồng bộ chống double-submit (double-click / double-tap nhanh) —
  // isSubmitting là state React, cập nhật bất đồng bộ nên 2 lần gọi liên tiếp
  // trong cùng tick vẫn có thể lọt qua nếu chỉ dựa vào nó.
  const isSubmittingRef = useRef(false);

  function toggleOption(optionId: string) {
    if (result) return; // đã nộp — không cho đổi lựa chọn nữa
    setSelectedIds((prev) => {
      if (isMultiple) {
        return prev.includes(optionId)
          ? prev.filter((id) => id !== optionId)
          : [...prev, optionId];
      }
      return [optionId];
    });
  }

  async function handleSubmit() {
    if (selectedIds.length === 0 || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setHasError(false);
    try {
      const res = await fetch(`/api/questions/${question.id}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedOptionIds: selectedIds,
          timeSpentSeconds: Math.round((Date.now() - startedAt) / 1000),
        }),
      });
      if (!res.ok) {
        setHasError(true);
        return;
      }
      setResult((await res.json()) as QuestionAttemptResponse);
    } catch {
      setHasError(true);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const questionText =
    typeof question.content.text === "string" ? question.content.text : "";
  const explanationText =
    typeof result?.explanation?.text === "string" ? result.explanation.text : null;

  return (
    <div className="flex flex-col gap-4 rounded-xl border-2 border-border bg-white p-4 md:p-6">
      <p className="font-sans text-sm font-medium text-foreground">{questionText}</p>

      <div className="flex flex-col gap-2">
        {question.options.map((option) => {
          const content = option.content as QuestionOptionContent;
          const isSelected = selectedIds.includes(option.id);
          const isCorrectOption = result?.correctOptionIds.includes(option.id) ?? false;
          const showFeedback = result !== null;

          return (
            <button
              key={option.id}
              type="button"
              disabled={showFeedback}
              onClick={() => toggleOption(option.id)}
              className={cn(
                "rounded-lg border-2 px-3 py-2 text-left font-sans text-sm transition-colors",
                isSelected && !showFeedback && "border-brand bg-brand/5",
                !isSelected && !showFeedback && "border-border hover:bg-muted/50",
                showFeedback && isCorrectOption && "border-emerald-500 bg-emerald-500/10",
                showFeedback && isSelected && !isCorrectOption && "border-destructive bg-destructive/10",
                showFeedback && !isSelected && !isCorrectOption && "border-border opacity-60",
              )}
            >
              {content.text ?? ""}
            </button>
          );
        })}
      </div>

      {!result && (
        <Button
          onClick={handleSubmit}
          disabled={selectedIds.length === 0 || isSubmitting}
          className="self-start"
        >
          {isSubmitting ? t("submitting") : t("submit")}
        </Button>
      )}

      {hasError && (
        <p className="font-sans text-sm text-destructive">{t("submitFailed")}</p>
      )}

      {result && (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <p
            className={cn(
              "font-sans text-sm font-semibold",
              result.isCorrect ? "text-emerald-600" : "text-destructive",
            )}
          >
            {result.isCorrect ? t("correct") : t("incorrect")}
          </p>
          {explanationText && (
            <p className="font-sans text-sm text-muted-foreground">{explanationText}</p>
          )}
          {result.updatedMastery.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {result.updatedMastery.map((mastery) => (
                <MasteryBadge key={mastery.skillId} mastery={mastery} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
