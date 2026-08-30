import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordContent } from "./forgot-password-content";

export default function ForgotPasswordPage() {
  return (
    <AuthShell icon="🔑">
      <ForgotPasswordContent />
    </AuthShell>
  );
}
