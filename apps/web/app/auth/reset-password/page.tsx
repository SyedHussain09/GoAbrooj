import type { Metadata } from "next";

import { requestPasswordResetAction } from "../actions";
import { AuthEmailForm } from "@/components/auth-email-form";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      intro="We send the same generic response whether or not an account exists."
    >
      <AuthEmailForm
        action={requestPasswordResetAction}
        buttonLabel="Send password-reset link"
      />
      <p className="auth-switch">
        <a href="/auth/sign-in">Return to sign in</a>
      </p>
    </AuthShell>
  );
}
