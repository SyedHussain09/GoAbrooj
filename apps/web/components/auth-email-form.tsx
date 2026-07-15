"use client";

import { useActionState } from "react";
import { ArrowRight, Mail } from "lucide-react";

import type { AuthActionState } from "@/app/auth/actions";

const initialState: AuthActionState = { status: "idle", message: "" };

export function AuthEmailForm({
  action,
  buttonLabel,
}: {
  action: (
    state: AuthActionState,
    formData: FormData,
  ) => Promise<AuthActionState>;
  buttonLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} className="auth-form auth-email-form">
      <label>
        <span>Email address</span>
        <div className="field-shell">
          <Mail size={17} aria-hidden="true" />
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </div>
      </label>
      {state.message && (
        <p
          className={`form-message form-message-${state.status}`}
          role="status"
        >
          {state.message}
        </p>
      )}
      <button
        className="button button-secondary"
        type="submit"
        disabled={pending}
      >
        {pending ? "Working securely…" : buttonLabel}
        {!pending && <ArrowRight size={17} aria-hidden="true" />}
      </button>
    </form>
  );
}
