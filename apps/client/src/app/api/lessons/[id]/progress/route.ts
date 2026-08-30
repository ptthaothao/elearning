import { lessonExists, ProgressRegressionError, setLessonProgress } from "@study-platform/domain";
import { lessonProgressUpdateRequestSchema, uuidSchema } from "@study-platform/contracts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Sprint 2 #5 — POST /api/lessons/:id/progress (đổi trạng thái
// not_started/in_progress/completed).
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
    return Response.json({ error: "INVALID_INPUT", message: "Body không phải JSON hợp lệ" }, { status: 400 });
  }

  const body = lessonProgressUpdateRequestSchema.safeParse(requestBody);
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
    // S2-024 — check lesson tồn tại/published (qua RLS) trước khi upsert,
    // tránh để FK constraint reject và lộ ra như lỗi 500.
    if (!(await lessonExists(supabase, id))) {
      return Response.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    const result = await setLessonProgress(supabase, user.id, id, body.data.status);
    return Response.json(result);
  } catch (error) {
    if (error instanceof ProgressRegressionError) {
      return Response.json(
        {
          error: "PROGRESS_REGRESSION",
          message: error.message,
          currentStatus: error.currentStatus,
        },
        { status: 409 },
      );
    }
    return Response.json(
      { error: "UPDATE_PROGRESS_FAILED", message: (error as Error).message },
      { status: 500 },
    );
  }
}
