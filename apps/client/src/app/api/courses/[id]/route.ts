import { getCourseTree } from "@study-platform/domain";
import { uuidSchema } from "@study-platform/contracts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Sprint 2 #3 — GET /api/courses/:id (course → module → lesson tree, chỉ
// published). Không có trong mục 5 API design system-design.md — tự thiết
// kế theo pattern chung, giống api/education-levels.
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

  let course;
  try {
    course = await getCourseTree(supabase, id, user.id);
  } catch (error) {
    return Response.json(
      { error: "FETCH_COURSE_FAILED", message: (error as Error).message },
      { status: 500 },
    );
  }

  if (!course) {
    return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  return Response.json(course);
}
