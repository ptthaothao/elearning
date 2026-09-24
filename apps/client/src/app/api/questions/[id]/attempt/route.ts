import {
  QuestionNotFoundError,
  UnsupportedQuestionTypeError,
  submitQuestionAttempt,
} from "@study-platform/domain";
import { questionAttemptRequestSchema, uuidSchema } from "@study-platform/contracts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Sprint 3 #7 — mục 5.2 POST /api/questions/:id/attempt. Chấm điểm + ghi
// attempt + mistake bank + mastery chạy atomic trong RPC apply_question_attempt
// (xem packages/domain/src/question.ts).
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!uuidSchema.safeParse(id).success) {
    return Response.json({ error: "INVALID_ID" }, { status: 400 });
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return Response.json(
      { error: "INVALID_INPUT", message: "Body không phải JSON hợp lệ" },
      { status: 400 },
    );
  }

  const body = questionAttemptRequestSchema.safeParse(requestBody);
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  }

  try {
    const result = await submitQuestionAttempt(
      supabase,
      user.id,
      id,
      body.data.selectedOptionIds,
      body.data.timeSpentSeconds,
      { type: "practice" },
    );
    return Response.json(result);
  } catch (error) {
    if (error instanceof QuestionNotFoundError) {
      return Response.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    if (error instanceof UnsupportedQuestionTypeError) {
      return Response.json({ error: "UNSUPPORTED_QUESTION_TYPE" }, { status: 400 });
    }
    return Response.json(
      { error: "SUBMIT_ATTEMPT_FAILED", message: (error as Error).message },
      { status: 500 },
    );
  }
}
