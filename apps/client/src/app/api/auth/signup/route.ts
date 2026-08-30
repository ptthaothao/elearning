import { z } from "zod";
import {
  createSupabaseServerClient,
  clearPkceVerifierCookies,
} from "@/lib/supabase/server";
import { mapAuthError } from "@/lib/auth/error-mapper";

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().min(1),
});

export async function POST(request: Request) {
  const body = signupSchema.safeParse(await request.json());
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const { email, password, displayName } = body.data;
  const supabase = await createSupabaseServerClient();

  // learner_profile được tạo tự động qua trigger on_auth_user_created
  // (xem supabase/migrations/20260830120000_auto_create_learner_profile.sql),
  // đọc display_name từ user_metadata truyền ở đây. Không dùng emailRedirectTo
  // (link) — email xác nhận chỉ chứa mã OTP (xem
  // supabase/templates/confirmation.html), verify bằng verifyOtp() phía client.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName },
    },
  });
  await clearPkceVerifierCookies();

  if (error) {
    return Response.json(
      { error: "SIGNUP_FAILED", messageKey: mapAuthError(error) },
      { status: 400 },
    );
  }

  return Response.json({ user: data.user }, { status: 201 });
}
