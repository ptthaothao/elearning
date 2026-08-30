import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const onboardingSchema = z.object({
  educationLevelId: z.string().uuid(),
});

// Sprint 1 #10 — chọn education_level, tạo learner_profile (đã có sẵn từ
// trigger signup) + program_membership. Không có contract sẵn trong 2 file
// design cho endpoint này (chỉ nói "tạo learner_profile + program_membership"),
// nên tự thiết kế: mọi learning_program thuộc education_level đã chọn sẽ được
// join tự động — hợp lý cho MVP vì hiện chỉ có 1 program/level (Toán 12).
export async function POST(request: Request) {
  const body = onboardingSchema.safeParse(await request.json());
  if (!body.success) {
    return Response.json(
      { error: "INVALID_INPUT", message: body.error.message },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  }

  const { educationLevelId } = body.data;

  const { error: profileError } = await supabase
    .from("learner_profile")
    .update({
      education_level_id: educationLevelId,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (profileError) {
    return Response.json(
      { error: "UPDATE_PROFILE_FAILED", message: profileError.message },
      { status: 500 },
    );
  }

  const { data: programs, error: programsError } = await supabase
    .from("learning_program")
    .select("id")
    .eq("education_level_id", educationLevelId);

  if (programsError) {
    return Response.json(
      { error: "FETCH_PROGRAMS_FAILED", message: programsError.message },
      { status: 500 },
    );
  }

  if (programs.length > 0) {
    const { error: membershipError } = await supabase
      .from("program_membership")
      .upsert(
        programs.map((p) => ({
          learner_id: user.id,
          learning_program_id: p.id,
        })),
        { onConflict: "learner_id,learning_program_id" },
      );

    if (membershipError) {
      return Response.json(
        { error: "CREATE_MEMBERSHIP_FAILED", message: membershipError.message },
        { status: 500 },
      );
    }
  }

  return Response.json({ ok: true });
}
