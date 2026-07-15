"use client";

import { LoaderCircle, Save } from "lucide-react";
import { FormEvent, useState } from "react";

import type { PreferencesInput } from "./preferences-schema";

export function PreferencesForm({ initial }: { initial: PreferencesInput }) {
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  function setValue(key: keyof PreferencesInput, checked: boolean) {
    setValues((current) => ({ ...current, [key]: checked }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/settings/preferences", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json()) as { message?: string };
      setMessage(
        payload.message ??
          (response.ok
            ? "Your preferences are saved."
            : "Your preferences could not be saved."),
      );
    } catch {
      setMessage("Preferences are temporarily unavailable.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="settings-preferences" onSubmit={submit}>
      <label>
        <span>
          <strong>Reduce interface motion</strong>
          <small>Use quieter transitions in your private workspace.</small>
        </span>
        <input
          type="checkbox"
          checked={values.reducedMotion}
          onChange={(event) => setValue("reducedMotion", event.target.checked)}
        />
      </label>
      <label>
        <span>
          <strong>Essential service email</strong>
          <small>Account, security, and service messages.</small>
        </span>
        <input
          type="checkbox"
          checked={values.emailServiceMessages}
          onChange={(event) =>
            setValue("emailServiceMessages", event.target.checked)
          }
        />
      </label>
      <label>
        <span>
          <strong>Product news and offers</strong>
          <small>Optional. Off by default and recorded as consent.</small>
        </span>
        <input
          type="checkbox"
          checked={values.emailMarketing}
          onChange={(event) => setValue("emailMarketing", event.target.checked)}
        />
      </label>
      <button className="button button-primary" type="submit" disabled={saving}>
        {saving ? (
          <LoaderCircle className="spinner" size={16} />
        ) : (
          <Save size={16} />
        )}
        {saving ? "Saving…" : "Save preferences"}
      </button>
      {message && (
        <p className="form-message" role="status">
          {message}
        </p>
      )}
    </form>
  );
}
