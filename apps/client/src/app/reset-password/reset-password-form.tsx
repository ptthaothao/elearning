"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { z } from "zod";
import type { AuthErrorKey } from "@/lib/auth/error-mapper";
import { Button } from "@/components/ui/button";

const resetPasswordSchema = z
  .object({
    password: z.string().min(8),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
  });

export function ResetPasswordForm() {
  const router = useRouter();
  const t = useTranslations("auth.resetPassword");
  const tErrors = useTranslations("auth.errors");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(t("passwordMismatch"));
      return;
    }

    setIsSubmitting(true);

    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    setIsSubmitting(false);

    if (!res.ok) {
      const body = await res.json();
      const key: AuthErrorKey = body.messageKey ?? "unknown";
      setError(tErrors(key));
      return;
    }

    router.push("/login?resetSuccess=1");
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold text-brand">
        {t("title")}
      </h1>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="font-sans text-sm">
          {t("passwordLabel")}
        </label>
        <input
          id="password"
          type="password"
          placeholder={t("passwordPlaceholder")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
          className="rounded-base border border-border bg-background px-3 py-2 font-sans text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="confirmPassword" className="font-sans text-sm">
          {t("confirmPasswordLabel")}
        </label>
        <input
          id="confirmPassword"
          type="password"
          placeholder={t("confirmPasswordPlaceholder")}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          minLength={8}
          required
          className="rounded-base border border-border bg-background px-3 py-2 font-sans text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-base border border-error/30 bg-error/10 px-3 py-2 font-sans text-sm text-error"
        >
          {error}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? t("submittingButton") : t("submitButton")}
      </Button>
    </form>
  );
}
