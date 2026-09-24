import type { MasteryLabel, QuestionDifficulty } from "@study-platform/contracts";

// system-design.md mục 3 — Skill Mastery. Hàm THUẦN, không import Supabase —
// mastery.test.ts phải chạy được không cần DB thật (mục 6 testing strategy).
//
// Việc GHI mastery thật sự chạy trong Postgres function apply_question_attempt()
// (supabase/migrations/20260831060000_apply_question_attempt_fn.sql) vì
// supabase-js không có multi-statement transaction để làm đúng
// SELECT...FOR UPDATE (mục 3.3, chống race condition). Công thức ở đây và
// công thức trong SQL function PHẢI khớp nhau tuyệt đối — xem cảnh báo ở đầu
// file SQL đó. Hàm calculateMasteryUpdate() này tồn tại để: (1) unit test
// theo đúng ví dụ số mục 3.2, (2) làm nguồn tham chiếu single-source-of-truth
// khi cần đọc lại công thức bằng TypeScript.

export const DIFFICULTY_WEIGHT: Record<QuestionDifficulty, number> = {
  easy: 0.8,
  medium: 1.0,
  hard: 1.3,
};

const ALPHA_BASE = 0.25;
const ALPHA_MIN = 0.05;
const ALPHA_MAX = 0.4;
const CONFIDENCE_SATURATION_ATTEMPTS = 8;

export interface CalculateMasteryUpdateInput {
  oldMastery: number;
  oldTotalAttempts: number;
  isCorrect: boolean;
  difficulty: QuestionDifficulty;
  /** question_skill.weight — mức độ câu hỏi này liên quan tới skill đang tính (0, 1] */
  skillWeight: number;
}

export interface CalculateMasteryUpdateResult {
  newMastery: number;
  newTotalAttempts: number;
  newConfidence: number;
  alphaEffective: number;
}

export function calculateMasteryUpdate(
  input: CalculateMasteryUpdateInput,
): CalculateMasteryUpdateResult {
  const difficultyWeight = DIFFICULTY_WEIGHT[input.difficulty];
  const effectiveWeight = difficultyWeight * input.skillWeight;
  const observedScore = input.isCorrect ? 1.0 : 0.0;

  const alphaEffective = Math.min(
    Math.max(ALPHA_BASE * effectiveWeight, ALPHA_MIN),
    ALPHA_MAX,
  );

  const newMastery =
    input.oldMastery + alphaEffective * (observedScore - input.oldMastery);
  const newTotalAttempts = input.oldTotalAttempts + 1;
  const newConfidence = Math.min(
    1.0,
    newTotalAttempts / CONFIDENCE_SATURATION_ATTEMPTS,
  );

  return { newMastery, newTotalAttempts, newConfidence, alphaEffective };
}

// mục 5.4 — label tính ở service layer, không phải cột DB.
const CONFIDENCE_INSUFFICIENT_THRESHOLD = 0.3;
const MASTERY_WEAK_THRESHOLD = 0.6;
const MASTERY_STRONG_THRESHOLD = 0.8;

export function getMasteryLabel(
  masteryScore: number,
  confidence: number,
): MasteryLabel {
  if (confidence < CONFIDENCE_INSUFFICIENT_THRESHOLD) {
    return "insufficient_data";
  }
  if (masteryScore < MASTERY_WEAK_THRESHOLD) {
    return "weak";
  }
  if (masteryScore <= MASTERY_STRONG_THRESHOLD) {
    return "developing";
  }
  return "strong";
}
