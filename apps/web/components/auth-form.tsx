"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

import type { AuthActionState } from "@/app/auth/actions";

const emptyState: AuthActionState = { status: "idle", message: "" };

export function AuthForm({
  mode,
  action,
  initialState = emptyState,
}: {
  mode: "sign-in" | "sign-up";
  action: (
    state: AuthActionState,
    formData: FormData,
  ) => Promise<AuthActionState>;
  initialState?: AuthActionState;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const isSignUp = mode === "sign-up";

  return (
    <form action={formAction} className="auth-form">
      <label htmlFor="auth-email">
        <span>Email address</span>
        <div className="field-shell">
          <Mail size={17} aria-hidden="true" />
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </div>
      </label>
      <div className="auth-field-group">
        <label htmlFor="auth-password">Password</label>
        <div className="field-shell">
          <LockKeyhole size={17} aria-hidden="true" />
          <input
            id="auth-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            required
            minLength={10}
            maxLength={128}
          />
          <button
            className="password-toggle"
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? (
              <EyeOff size={17} aria-hidden="true" />
            ) : (
              <Eye size={17} aria-hidden="true" />
            )}
          </button>
        </div>
        {isSignUp && (
          <small>At least 10 characters. Use a unique password.</small>
        )}
      </div>
      {isSignUp && (
        <div className="auth-field-group">
          <label htmlFor="auth-confirmation">Confirm password</label>
          <div className="field-shell">
            <LockKeyhole size={17} aria-hidden="true" />
            <input
              id="auth-confirmation"
              name="confirmation"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={128}
            />
          </div>
        </div>
      )}
      {state.message && (
        <p
          className={`form-message form-message-${state.status}`}
          role="status"
        >
          {state.message}
        </p>
      )}
      <button
        className="button button-primary"
        type="submit"
        disabled={pending}
      >
        {pending
          ? "Working securely…"
          : isSignUp
            ? "Create my account"
            : "Sign in"}
        {!pending && <ArrowRight size={17} aria-hidden="true" />}
      </button>
      <p className="auth-terms">
        By continuing, you agree to review the <a href="/terms">terms</a> and{" "}
        <a href="/privacy">privacy notice</a>.
      </p>
    </form>
  );
}
