import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginContent } from "./login-content";

export default function LoginPage() {
  return (
    <AuthShell icon="👋">
      <Suspense>
        <LoginContent />
      </Suspense>
    </AuthShell>
  );
}
