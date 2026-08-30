import { createSupabaseServerClient } from "@/lib/supabase/server";

// Không nằm trong task Sprint 1 #6 nhưng cần để UI xử lý session (task #9)
// có nơi gọi đăng xuất — cùng module auth, effort không đáng kể thêm task riêng.
export async function POST() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return Response.json({ ok: true }, { status: 200 });
}
