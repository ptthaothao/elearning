import { AuthShell } from "@/components/auth/auth-shell";
import { SignupContent } from "./signup-content";

export default function SignupPage() {
  return (
    <AuthShell icon="✍️">
      <SignupContent />
    </AuthShell>
  );
}
