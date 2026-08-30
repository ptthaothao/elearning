"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { AuthErrorKey } from "@/lib/auth/error-mapper";
import { DuoButton } from "@/components/auth/duo-button";
import { DuoInput } from "@/components/auth/duo-input";

export function SignupContent() {
  const router = useRouter();
  const t = useTranslations("auth.errors");
  const tSignup = useTranslations("auth.signup");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, email, password }),
    });

    setIsSubmitting(false);

    if (!res.ok) {
      const body = await res.json();
      const key: AuthErrorKey = body.messageKey ?? "unknown";
      setError(t(key));
      return;
    }

    router.push(`/verify-email?email=${encodeURIComponent(email)}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-brand">
          {tSignup("title")}
        </h1>
        <p className="mt-2 font-sans text-sm text-muted-foreground">
          {tSignup("description")}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <DuoInput
          id="displayName"
          label={tSignup("displayNameLabel")}
          type="text"
          placeholder={tSignup("displayNamePlaceholder")}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />
        <DuoInput
          id="email"
          label={tSignup("emailLabel")}
          type="email"
          placeholder={tSignup("emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <DuoInput
          id="password"
          label={tSignup("passwordLabel")}
          type="password"
          placeholder={tSignup("passwordPlaceholder")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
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
          {isSubmitting ? tSignup("submittingButton") : tSignup("submitButton")}
        </DuoButton>
      </form>

      <p className="text-center font-sans text-sm text-muted-foreground">
        {tSignup("haveAccountText")}{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          {tSignup("loginLink")}
        </Link>
      </p>
    </div>
  );
}
