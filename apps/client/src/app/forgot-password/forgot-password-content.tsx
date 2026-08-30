"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { AuthErrorKey } from "@/lib/auth/error-mapper";
import { DuoButton } from "@/components/auth/duo-button";
import { DuoInput } from "@/components/auth/duo-input";

export function ForgotPasswordContent() {
  const router = useRouter();
  const t = useTranslations("auth.forgotPassword");
  const tErrors = useTranslations("auth.errors");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    setIsSubmitting(false);

    if (!res.ok) {
      const body = await res.json();
      const key: AuthErrorKey = body.messageKey ?? "unknown";
      setError(tErrors(key));
      return;
    }

    setSentTo(email);
  }

  async function handleVerifyCode(e: FormEvent) {
    e.preventDefault();
    setCodeError(null);
    setIsVerifying(true);

    const res = await fetch("/api/auth/verify-recovery-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: sentTo, token: code }),
    });

    setIsVerifying(false);

    if (!res.ok) {
      const body = await res.json();
      const key: AuthErrorKey = body.messageKey ?? "unknown";
      setCodeError(tErrors(key));
      return;
    }

    router.push("/reset-password");
  }

  if (sentTo) {
    return (
      <div className="flex flex-col gap-4 text-center">
        <h1 className="font-display text-2xl font-bold text-brand">
          {t("checkEmailTitle")}
        </h1>
        <p className="font-sans text-sm text-foreground">
          {t("checkEmailMessage", { email: sentTo })}
        </p>
        <form onSubmit={handleVerifyCode} className="flex flex-col gap-4 text-left">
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
              className="rounded-xl border-2 border-error/30 bg-error/10 px-4 py-3 font-sans text-sm text-error"
            >
              {codeError}
            </p>
          )}
          <DuoButton type="submit" disabled={isVerifying}>
            {isVerifying ? t("verifyingButton") : t("verifyButton")}
          </DuoButton>
        </form>
        <Link
          href="/login"
          className="font-sans text-sm font-semibold text-brand hover:underline"
        >
          {t("backToLogin")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-brand">
          {t("title")}
        </h1>
        <p className="mt-2 font-sans text-sm text-muted-foreground">
          {t("description")}
        </p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <DuoInput
          id="email"
          label={t("emailLabel")}
          type="email"
          placeholder={t("emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {error && (
          <p
            role="alert"
            className="rounded-xl border-2 border-error/30 bg-error/10 px-4 py-3 font-sans text-sm text-error"
          >
            {error}
          </p>
        )}
        <DuoButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? t("submittingButton") : t("submitButton")}
        </DuoButton>
      </form>
      <Link
        href="/login"
        className="text-center font-sans text-sm font-semibold text-brand hover:underline"
      >
        {t("backToLogin")}
      </Link>
    </div>
  );
}
