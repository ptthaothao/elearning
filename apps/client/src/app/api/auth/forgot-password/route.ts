import { z } from "zod";
import {
  createSupabaseServerClient,
  clearPkceVerifierCookies,
} from "@/lib/supabase/server";
import { mapAuthError } from "@/lib/auth/error-mapper";

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const body = forgotPasswordSchema.safeParse(await request.json());
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const { email } = body.data;
  const supabase = await createSupabaseServerClient();

  // Không dùng redirectTo/link: email chỉ chứa mã OTP 6 số (xem
  // supabase/templates/recovery.html) để tránh việc link bị trình quét bảo
  // mật của email client (Gmail...) tự động bấm trước, tiêu thụ mất token.
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  await clearPkceVerifierCookies();

  // Chống email enumeration: dù email có tồn tại hay không, Supabase luôn trả
  // thành công (không có mã lỗi "user not found" ở đây). Chỉ báo lỗi thật khi
  // bị rate-limit — thông tin đó không lộ email nào đã đăng ký.
  if (error && error.code === "over_email_send_rate_limit") {
    return Response.json(
      { error: "RATE_LIMITED", messageKey: mapAuthError(error) },
      { status: 429 },
    );
  }

  return Response.json({ ok: true }, { status: 200 });
}
