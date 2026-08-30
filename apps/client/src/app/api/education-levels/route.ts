import { createSupabaseServerClient } from "@/lib/supabase/server";

// Không có trong mục 5 API Design của system-design.md (chỉ có API cho
// lesson/question/attempt/mastery) — endpoint này cần cho Sprint 1 #10
// (chọn education_level lúc onboarding), tự thiết kế theo pattern chung.
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("education_level")
    .select("id, code, label, sort_order")
    .order("sort_order");

  if (error) {
    return Response.json(
      { error: "FETCH_FAILED", message: error.message },
      { status: 500 },
    );
  }

  return Response.json({
    levels: data.map((l) => ({
      id: l.id,
      code: l.code,
      label: l.label,
      sortOrder: l.sort_order,
    })),
  });
}
