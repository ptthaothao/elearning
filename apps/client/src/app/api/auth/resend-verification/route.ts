import { z } from "zod";
import {
  createSupabaseServerClient,
  clearPkceVerifierCookies,
} from "@/lib/supabase/server";
import { mapAuthError } from "@/lib/auth/error-mapper";

const resendVerificationSchema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const body = resendVerificationSchema.safeParse(await request.json());
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const { email } = body.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
  });
  await clearPkceVerifierCookies();

  if (error) {
    return Response.json(
      { error: "RESEND_FAILED", messageKey: mapAuthError(error) },
      { status: 400 },
    );
  }

  return Response.json({ ok: true }, { status: 200 });
}
