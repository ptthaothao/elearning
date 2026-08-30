import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapAuthError } from "@/lib/auth/error-mapper";

const verifyRecoveryOtpSchema = z.object({
  email: z.string().email(),
  token: z.string().min(1),
});

export async function POST(request: Request) {
  const body = verifyRecoveryOtpSchema.safeParse(await request.json());
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const { email, token } = body.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: "recovery",
  });

  if (error) {
    return Response.json(
      { error: "VERIFY_FAILED", messageKey: mapAuthError(error) },
      { status: 400 },
    );
  }

  return Response.json({ ok: true }, { status: 200 });
}
