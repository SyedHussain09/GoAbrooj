import type { Metadata } from "next";

import { signUpAction } from "../actions";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = {
  title: "Create account",
  robots: { index: false, follow: false },
};

export default function SignUpPage() {
  return (
    <AuthShell
      title="Start with your real goal"
      intro="Create an account, verify your email, then build only the profile your chosen decision needs."
    >
      <AuthForm mode="sign-up" action={signUpAction} />
      <p className="auth-switch">
        Already have an account? <a href="/auth/sign-in">Sign in</a>
      </p>
    </AuthShell>
  );
}
