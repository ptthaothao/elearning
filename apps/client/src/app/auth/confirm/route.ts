import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Route dùng chung cho mọi link Supabase gửi qua email (xác nhận signup,
// đặt lại mật khẩu...). Pattern theo docs Supabase Auth SSR: link trỏ tới
// đây kèm token_hash + type + next, verifyOtp() rồi redirect theo next.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/login";

  if (token_hash && type) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });

    if (!error) {
      redirect(next);
    }

    // recovery hết hạn -> quay lại forgot-password để xin link mới; các loại
    // link khác (signup...) hết hạn -> quay lại verify-email để gửi lại.
    if (type === "recovery") {
      redirect("/reset-password?error=resetLinkExpired");
    }
    const email = searchParams.get("email");
    const emailParam = email ? `&email=${encodeURIComponent(email)}` : "";
    redirect(`/verify-email?error=expired${emailParam}`);
  }

  redirect("/login");
}
