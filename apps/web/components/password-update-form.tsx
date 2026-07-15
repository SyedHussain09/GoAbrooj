"use client";

import { useActionState } from "react";
import { LockKeyhole } from "lucide-react";

import { type AuthActionState, updatePasswordAction } from "@/app/auth/actions";

const initialState: AuthActionState = { status: "idle", message: "" };

export function PasswordUpdateForm() {
  const [state, formAction, pending] = useActionState(
    updatePasswordAction,
    initialState,
  );
  return (
    <form action={formAction} className="auth-form">
      {[
        ["password", "New password"],
        ["confirmation", "Confirm new password"],
      ].map(([name, label]) => (
        <label key={name}>
          <span>{label}</span>
          <div className="field-shell">
            <LockKeyhole size={17} aria-hidden="true" />
            <input
              name={name}
              type="password"
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={128}
            />
          </div>
        </label>
      ))}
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
          ? "Revoking old sessions…"
          : "Set password and revoke sessions"}
      </button>
    </form>
  );
}
