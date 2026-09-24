import type { QuestionDifficulty, QuestionForPractice, QuestionType } from "@study-platform/contracts";
import { QuestionAnswerCard } from "@/components/practice/question-answer-card";

interface MiniQuizOption {
  id: string;
  content: Record<string, unknown>;
}

interface MiniQuizBlockProps {
  content: Record<string, unknown>;
}

// Sprint 3 #13 — wiring mini_quiz vào API attempt thật. content đã được
// getLessonById() nhúng sẵn questionType/difficulty/text/options (xem
// curriculum.ts) nên không cần round-trip riêng để render.
export function MiniQuizBlock({ content }: MiniQuizBlockProps) {
  const questionId = typeof content.questionId === "string" ? content.questionId : null;
  const options = Array.isArray(content.options) ? (content.options as MiniQuizOption[]) : [];

  if (!questionId || options.length === 0) {
    return null; // seed/content lỗi hoặc question chưa published — không render gì thay vì crash
  }

  const question: QuestionForPractice = {
    id: questionId,
    questionType: (content.questionType as QuestionType) ?? "single_choice",
    difficulty: (content.difficulty as QuestionDifficulty) ?? "medium",
    content: { text: content.text },
    options,
  };

  return <QuestionAnswerCard question={question} />;
}
