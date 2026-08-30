"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { AuthErrorKey } from "@/lib/auth/error-mapper";
import { DuoButton } from "@/components/auth/duo-button";
import { DuoInput } from "@/components/auth/duo-input";

export function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("auth.errors");
  const tLogin = useTranslations("auth.login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<AuthErrorKey | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">(
    "idle",
  );

  const showResetSuccess = searchParams.get("resetSuccess") === "1";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setErrorKey(null);
    setResendState("idle");
    setIsSubmitting(true);

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    setIsSubmitting(false);

    if (!res.ok) {
      const body = await res.json();
      const key: AuthErrorKey = body.messageKey ?? "unknown";
      setError(t(key));
      setErrorKey(key);
      return;
    }

    router.push("/");
    router.refresh();
  }

  async function handleResendVerification() {
    setResendState("sending");
    const res = await fetch("/api/auth/resend-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    setResendState(res.ok ? "sent" : "idle");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-brand">
          {tLogin("title")}
        </h1>
        <p className="mt-2 font-sans text-sm text-muted-foreground">
          {tLogin("description")}
        </p>
      </div>

      {showResetSuccess && (
        <p
          role="status"
          className="rounded-xl border-2 border-success/30 bg-success/10 px-4 py-3 text-center font-sans text-sm font-medium text-success"
        >
          {tLogin("resetSuccessBanner")}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <DuoInput
          id="email"
          label={tLogin("emailLabel")}
          type="email"
          placeholder={tLogin("emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <DuoInput
          id="password"
          label={tLogin("passwordLabel")}
          type="password"
          placeholder={tLogin("passwordPlaceholder")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <Link
          href="/forgot-password"
          className="-mt-2 self-end font-sans text-sm font-semibold text-brand hover:underline"
        >
          {tLogin("forgotPasswordLink")}
        </Link>

        {error && (
          <div
            role="alert"
            className="rounded-xl border-2 border-error/30 bg-error/10 px-4 py-3 font-sans text-sm text-error"
          >
            <p>{error}</p>
            {errorKey === "emailNotVerified" && (
              <p className="mt-1">
                {resendState === "sent" ? (
                  <span>{tLogin("resendVerificationSent")}</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendState === "sending"}
                    className="font-semibold underline underline-offset-2 disabled:opacity-50"
                  >
                    {tLogin("resendVerificationLink")}
                  </button>
                )}
              </p>
            )}
          </div>
        )}

        <DuoButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? tLogin("submittingButton") : tLogin("submitButton")}
        </DuoButton>
      </form>

      <p className="text-center font-sans text-sm text-muted-foreground">
        {tLogin("noAccountText")}{" "}
        <Link href="/signup" className="font-semibold text-brand hover:underline">
          {tLogin("signupLink")}
        </Link>
      </p>
    </div>
  );
}
