import type { Metadata } from "next";

import { googleSignInAction, magicLinkAction, signInAction } from "../actions";
import { AuthEmailForm } from "@/components/auth-email-form";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { inspectCurrentServerEnvironment } from "@/lib/server-environment";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

const notices: Record<
  string,
  { status: "error" | "success"; message: string }
> = {
  verification: {
    status: "error",
    message: "That sign-in link is invalid or expired. Request a new one.",
  },
  service: {
    status: "error",
    message: "Secure account services are temporarily unavailable.",
  },
  configuration: {
    status: "error",
    message: "Secure sign-in is not configured yet.",
  },
  "oauth-disabled": {
    status: "error",
    message: "Google sign-in is not enabled for this deployment.",
  },
  "password-updated": {
    status: "success",
    message:
      "Your password was changed and prior sessions were revoked. Sign in again.",
  },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const parameters = await searchParams;
  const noticeKey = parameters.error ?? parameters.notice ?? "";
  const notice = notices[noticeKey];
  const inspection = inspectCurrentServerEnvironment();
  const googleEnabled =
    inspection.success && inspection.environment.GOOGLE_OAUTH_ENABLED;

  return (
    <AuthShell
      title="Welcome back"
      intro="Sign in to continue your private roadmap and evidence history."
    >
      <AuthForm
        mode="sign-in"
        action={signInAction}
        initialState={notice ? { ...notice } : { status: "idle", message: "" }}
      />
      <p className="auth-switch">
        <a href="/auth/reset-password">Forgot your password?</a>
      </p>
      <div className="auth-divider">
        <span>or use a passwordless option</span>
      </div>
      <AuthEmailForm
        action={magicLinkAction}
        buttonLabel="Email me a sign-in link"
      />
      {googleEnabled && (
        <form action={googleSignInAction} className="oauth-form">
          <button className="button button-secondary" type="submit">
            Continue with Google
          </button>
        </form>
      )}
      <p className="auth-switch">
        New to GoAbrooj? <a href="/auth/sign-up">Create an account</a>
      </p>
    </AuthShell>
  );
}
