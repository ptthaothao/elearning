import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapAuthError } from "@/lib/auth/error-mapper";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  const body = loginSchema.safeParse(await request.json());
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(body.data);

  if (error) {
    return Response.json(
      { error: "LOGIN_FAILED", messageKey: mapAuthError(error) },
      { status: 401 },
    );
  }

  return Response.json({ user: data.user }, { status: 200 });
}
