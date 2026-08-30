import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapAuthError } from "@/lib/auth/error-mapper";

const resetPasswordSchema = z.object({
  password: z.string().min(8),
});

export async function POST(request: Request) {
  const body = resetPasswordSchema.safeParse(await request.json());
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const { password } = body.data;
  const supabase = await createSupabaseServerClient();

  // Yêu cầu session recovery đã được thiết lập qua /auth/confirm (verifyOtp
  // type=recovery) — updateUser() dùng session hiện tại từ cookie request.
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return Response.json(
      { error: "RESET_FAILED", messageKey: mapAuthError(error) },
      { status: 400 },
    );
  }

  // Không auto-login: buộc user tự đăng nhập lại bằng mật khẩu mới.
  await supabase.auth.signOut();

  return Response.json({ ok: true }, { status: 200 });
}
