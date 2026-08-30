import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "./reset-password-form";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { error } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isExpired = error === "resetLinkExpired" || !user;

  if (isExpired) {
    const t = await getTranslations("auth.resetPassword");
    const tErrors = await getTranslations("auth.errors");

    return (
      <main className="mx-auto flex max-w-lg flex-col gap-8 px-4 py-12 md:px-6">
        <section className="flex w-full flex-col gap-4 rounded-xl bg-white p-4 md:p-6">
          <h1 className="font-display text-2xl font-bold text-brand">
            {t("expiredTitle")}
          </h1>
          <p className="font-sans text-sm text-foreground">
            {tErrors("resetLinkExpired")}
          </p>
          <Link
            href="/forgot-password"
            className="font-sans text-sm text-brand hover:underline"
          >
            {t("requestNewLink")}
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-8 px-4 py-12 md:px-6">
      <section className="w-full rounded-xl bg-white p-4 md:p-6">
        <ResetPasswordForm />
      </section>
    </main>
  );
}
