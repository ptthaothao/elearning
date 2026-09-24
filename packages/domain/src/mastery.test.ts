import { describe, expect, it } from "vitest";
import { calculateMasteryUpdate, getMasteryLabel } from "./mastery";

// system-design.md mục 3.2 — ví dụ số dùng làm test case đầu tiên (đã tính
// tay sẵn, không có lý do để sai). 🔴 công thức này ảnh hưởng toàn bộ
// recommendation engine (Sprint 5) — sửa test này nghĩa là công thức đã đổi,
// phải đối chiếu lại mục 3 system-design trước khi sửa.
describe("calculateMasteryUpdate — mục 3.2 ví dụ số", () => {
  it("Q1: medium, weight=1.0, đúng — mastery 0.5 -> 0.625, confidence 0.5", () => {
    const result = calculateMasteryUpdate({
      oldMastery: 0.5,
      oldTotalAttempts: 3,
      isCorrect: true,
      difficulty: "medium",
      skillWeight: 1.0,
    });

    expect(result.alphaEffective).toBeCloseTo(0.25, 10);
    expect(result.newMastery).toBeCloseTo(0.625, 10);
    expect(result.newTotalAttempts).toBe(4);
    expect(result.newConfidence).toBeCloseTo(0.5, 10);
  });

  it("Q2: hard, weight=0.6, sai (nối tiếp Q1) — mastery 0.625 -> 0.503, confidence 0.625", () => {
    const result = calculateMasteryUpdate({
      oldMastery: 0.625,
      oldTotalAttempts: 4,
      isCorrect: false,
      difficulty: "hard",
      skillWeight: 0.6,
    });

    expect(result.alphaEffective).toBeCloseTo(0.195, 10);
    expect(result.newMastery).toBeCloseTo(0.503, 3);
    expect(result.newTotalAttempts).toBe(5);
    expect(result.newConfidence).toBeCloseTo(0.625, 10);
  });
});

describe("calculateMasteryUpdate — edge cases mục 3.3", () => {
  it("total_attempts=0: câu đầu tiên vẫn tính được, confidence thấp", () => {
    const result = calculateMasteryUpdate({
      oldMastery: 0,
      oldTotalAttempts: 0,
      isCorrect: true,
      difficulty: "easy",
      skillWeight: 1.0,
    });

    expect(result.newTotalAttempts).toBe(1);
    expect(result.newConfidence).toBeCloseTo(1 / 8, 10);
  });

  it("multi-skill weight thấp: alpha bị clamp về ALPHA_MIN=0.05, không âm quá mức", () => {
    const result = calculateMasteryUpdate({
      oldMastery: 0.5,
      oldTotalAttempts: 3,
      isCorrect: true,
      difficulty: "easy", // difficultyWeight 0.8
      skillWeight: 0.05, // effectiveWeight = 0.04 -> alpha thô = 0.01, clamp lên 0.05
    });

    expect(result.alphaEffective).toBeCloseTo(0.05, 10);
    expect(result.newMastery).toBeCloseTo(0.5 + 0.05 * 0.5, 10);
  });

  it("hard + weight=1.0 (mức cao nhất hợp lệ theo schema, weight<=1) — alpha=0.325, chưa chạm trần 0.4", () => {
    const result = calculateMasteryUpdate({
      oldMastery: 0.5,
      oldTotalAttempts: 3,
      isCorrect: true,
      difficulty: "hard",
      skillWeight: 1.0,
    });

    expect(result.alphaEffective).toBeCloseTo(0.325, 10);
  });

  it("skillWeight vượt ngoài khoảng hợp lệ (phòng thủ, DB đã CHECK weight<=1) vẫn bị clamp trần ALPHA_MAX=0.4", () => {
    const result = calculateMasteryUpdate({
      oldMastery: 0.5,
      oldTotalAttempts: 3,
      isCorrect: true,
      difficulty: "hard",
      skillWeight: 2.0,
    });

    expect(result.alphaEffective).toBeCloseTo(0.4, 10);
  });
});

describe("getMasteryLabel — mục 5.4 ngưỡng", () => {
  it("confidence < 0.3 -> insufficient_data bất kể mastery", () => {
    expect(getMasteryLabel(0.9, 0.29)).toBe("insufficient_data");
    expect(getMasteryLabel(0.1, 0.0)).toBe("insufficient_data");
  });

  it("mastery < 0.6 -> weak", () => {
    expect(getMasteryLabel(0.59, 0.5)).toBe("weak");
  });

  it("0.6 <= mastery <= 0.8 -> developing", () => {
    expect(getMasteryLabel(0.6, 0.5)).toBe("developing");
    expect(getMasteryLabel(0.8, 0.5)).toBe("developing");
  });

  it("mastery > 0.8 -> strong", () => {
    expect(getMasteryLabel(0.81, 0.5)).toBe("strong");
  });
});
