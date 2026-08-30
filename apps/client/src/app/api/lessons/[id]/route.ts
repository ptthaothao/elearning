import { getLessonById } from "@study-platform/domain";
import { uuidSchema } from "@study-platform/contracts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Sprint 2 #4 — mục 5.1 GET /api/lessons/:id (ẩn is_correct trước khi làm
// bài — chưa có field nào cần strip cho tới khi mini_quiz gắn question
// thật ở Sprint 3, nhưng DTO map đã đi qua getLessonById từ bây giờ).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!uuidSchema.safeParse(id).success) {
    return Response.json({ error: "INVALID_ID" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  }

  let lesson;
  try {
    lesson = await getLessonById(supabase, id);
  } catch (error) {
    return Response.json(
      { error: "FETCH_LESSON_FAILED", message: (error as Error).message },
      { status: 500 },
    );
  }

  if (!lesson) {
    return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  return Response.json(lesson);
}
