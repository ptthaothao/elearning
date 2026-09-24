import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  QuestionNotFoundError,
  UnsupportedQuestionTypeError,
  getQuestionForPractice,
  submitQuestionAttempt,
} from "./question";

// Regression cùng tinh thần S2-058 (curriculum.test.ts) — is_correct tuyệt
// đối không được lộ ra khỏi getQuestionForPractice(), dù DB trả về row có
// chứa field này (mô phỏng trường hợp select "*" nhầm ở tương lai).
function createFakeQuestionClient(rawOptions: Array<Record<string, unknown>>): SupabaseClient {
  const question = {
    id: "q-1",
    question_type: "single_choice",
    difficulty: "medium",
    content: { text: "1 + 1 = ?" },
    question_option: rawOptions,
  };

  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: question, error: null }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

describe("getQuestionForPractice — không lộ is_correct", () => {
  it("strip is_correct dù DB trả về row có chứa field này", async () => {
    const client = createFakeQuestionClient([
      { id: "opt-1", content: { text: "2" }, is_correct: true },
      { id: "opt-2", content: { text: "3" }, is_correct: false },
    ]);

    const question = await getQuestionForPractice(client, "q-1");

    expect(question).not.toBeNull();
    const serialized = JSON.stringify(question);
    expect(serialized).not.toContain("is_correct");
    expect(serialized).not.toContain("isCorrect");
    expect(question?.options).toEqual([
      { id: "opt-1", content: { text: "2" } },
      { id: "opt-2", content: { text: "3" } },
    ]);
  });
});

function createFakeRpcClient(
  rpcResult: { data: unknown; error: { message: string } | null },
): SupabaseClient {
  return {
    rpc: vi.fn().mockResolvedValue(rpcResult),
  } as unknown as SupabaseClient;
}

describe("submitQuestionAttempt — mapping response từ RPC apply_question_attempt", () => {
  it("map snake_case RPC result sang camelCase contract shape", async () => {
    const client = createFakeRpcClient({
      data: {
        is_correct: false,
        correct_option_ids: ["opt-1"],
        explanation: { text: "vì..." },
        updated_mastery: [
          { skill_id: "skill-1", skill_name: "Logarithm", mastery_score: 0.503, confidence: 0.625 },
        ],
      },
      error: null,
    });

    const result = await submitQuestionAttempt(client, "learner-1", "q-1", ["opt-2"], 34, {
      type: "practice",
    });

    expect(result).toEqual({
      isCorrect: false,
      correctOptionIds: ["opt-1"],
      explanation: { text: "vì..." },
      updatedMastery: [
        { skillId: "skill-1", skillName: "Logarithm", masteryScore: 0.503, confidence: 0.625 },
      ],
    });
  });

  it("QUESTION_NOT_FOUND từ RPC -> QuestionNotFoundError", async () => {
    const client = createFakeRpcClient({
      data: null,
      error: { message: "QUESTION_NOT_FOUND" },
    });

    await expect(
      submitQuestionAttempt(client, "learner-1", "missing", ["opt-1"], undefined, { type: "practice" }),
    ).rejects.toBeInstanceOf(QuestionNotFoundError);
  });

  it("UNSUPPORTED_QUESTION_TYPE từ RPC -> UnsupportedQuestionTypeError", async () => {
    const client = createFakeRpcClient({
      data: null,
      error: { message: "UNSUPPORTED_QUESTION_TYPE" },
    });

    await expect(
      submitQuestionAttempt(client, "learner-1", "q-numeric", ["opt-1"], undefined, { type: "practice" }),
    ).rejects.toBeInstanceOf(UnsupportedQuestionTypeError);
  });
});
