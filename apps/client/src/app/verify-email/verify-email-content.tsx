"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { AuthErrorKey } from "@/lib/auth/error-mapper";
import { Button } from "@/components/ui/button";
import { DuoInput } from "@/components/auth/duo-input";

const RESEND_COOLDOWN_SECONDS = 60;

export function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const expired = searchParams.get("error") === "expired";
  const t = useTranslations("auth.verifyEmail");
  const tErrors = useTranslations("auth.errors");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleResend() {
    setError(null);
    setResent(false);

    const res = await fetch("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    if (!res.ok) {
      const body = await res.json();
      const key: AuthErrorKey = body.messageKey ?? "unknown";
      setError(tErrors(key));
      return;
    }

    setResent(true);
    setCooldown(RESEND_COOLDOWN_SECONDS);
  }

  async function handleVerifyCode(e: FormEvent) {
    e.preventDefault();
    setCodeError(null);
    setIsVerifying(true);

    const res = await fetch("/api/auth/verify-signup-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token: code }),
    });

    setIsVerifying(false);

    if (!res.ok) {
      const body = await res.json();
      const key: AuthErrorKey = body.messageKey ?? "unknown";
      setCodeError(tErrors(key));
      return;
    }

    router.push("/onboarding");
  }

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-8 px-4 py-12 md:px-6">
      <section className="flex w-full flex-col gap-4 rounded-xl bg-white p-4 md:p-6">
        <h1 className="font-display text-2xl font-bold text-brand">
          {t("title")}
        </h1>
        <p className="font-sans text-sm text-foreground">
          {email ? t("message", { email }) : t("messageGeneric")}
        </p>
        {expired && (
          <p className="rounded-base border border-error/30 bg-error/10 px-3 py-2 font-sans text-sm text-error">
            {t("expiredNotice")}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-base border border-error/30 bg-error/10 px-3 py-2 font-sans text-sm text-error"
          >
            {error}
          </p>
        )}
        {resent && cooldown > 0 && (
          <p className="font-sans text-sm text-muted-foreground">
            {t("resendSent")}
          </p>
        )}
        <form onSubmit={handleVerifyCode} className="flex flex-col gap-4">
          <DuoInput
            id="code"
            label={t("codeLabel")}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder={t("codePlaceholder")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          {codeError && (
            <p
              role="alert"
              className="rounded-base border border-error/30 bg-error/10 px-3 py-2 font-sans text-sm text-error"
            >
              {codeError}
            </p>
          )}
          <Button type="submit" disabled={isVerifying}>
            {isVerifying ? t("verifyingButton") : t("verifyButton")}
          </Button>
        </form>
        <Button
          variant="secondary"
          onClick={handleResend}
          disabled={cooldown > 0 || !email}
        >
          {cooldown > 0
            ? t("resendCooldown", { seconds: cooldown })
            : t("resendButton")}
        </Button>
      </section>
    </main>
  );
}
