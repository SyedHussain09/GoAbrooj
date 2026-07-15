import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";
import { PasswordUpdateForm } from "@/components/password-update-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
};

export default function UpdatePasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      intro="A valid recovery session is required. Changing it revokes existing sessions."
    >
      <PasswordUpdateForm />
    </AuthShell>
  );
}
