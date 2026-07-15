import { Database, Languages, ShieldAlert } from "lucide-react";

import { PreferencesForm } from "@/features/settings/preferences-form";
import { PrivateDocumentUpload } from "@/features/storage/private-document-upload";
import { inspectCurrentServerEnvironment } from "@/lib/server-environment";
import {
  createServerSupabaseClient,
  getAuthContext,
} from "@/lib/supabase/server";

interface Preferences {
  preferred_language: string;
  reduced_motion: boolean;
  email_service_messages: boolean;
  email_marketing: boolean;
}

export default async function SettingsPage() {
  const [auth, environmentInspection] = await Promise.all([
    getAuthContext(),
    Promise.resolve(inspectCurrentServerEnvironment()),
  ]);
  let preferences: Preferences | null = null;
  let preferenceStatus: "connected" | "unconfigured" | "unavailable" =
    auth.status === "unconfigured" ? "unconfigured" : "unavailable";

  if (auth.status === "authenticated") {
    const client = await createServerSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client
          .from("user_preferences")
          .select(
            "preferred_language,reduced_motion,email_service_messages,email_marketing",
          )
          .maybeSingle();
        if (!error && data) {
          preferences = data as Preferences;
          preferenceStatus = "connected";
        }
      } catch {
        preferenceStatus = "unavailable";
      }
    }
  }

  const uploadsEnabled =
    auth.status === "authenticated" &&
    environmentInspection.success &&
    environmentInspection.environment.UPLOADS_ENABLED;
  const maxBytes = environmentInspection.success
    ? environmentInspection.environment.MAX_UPLOAD_BYTES
    : 10 * 1024 * 1024;

  return (
    <main className="settings-page">
      <div className="app-heading">
        <div>
          <span className="section-number">Settings</span>
          <h1>Account, access, and evidence controls.</h1>
        </div>
        <span
          className={`configuration-state ${preferenceStatus === "connected" ? "is-ready" : ""}`}
        >
          <span />
          {preferenceStatus === "connected"
            ? "Private data connected"
            : preferenceStatus === "unconfigured"
              ? "Secure setup required"
              : "Private data unavailable"}
        </span>
      </div>

      <div className="settings-grid">
        <section className="settings-card">
          <div className="settings-card-heading">
            <Database aria-hidden="true" />
            <div>
              <h2>Live preference record</h2>
              <p>This reads your row through Supabase Row Level Security.</p>
            </div>
          </div>
          {preferences ? (
            <dl className="settings-facts">
              <div>
                <dt>Language</dt>
                <dd>{preferences.preferred_language}</dd>
              </div>
              <div>
                <dt>Reduced motion</dt>
                <dd>{preferences.reduced_motion ? "On" : "Off"}</dd>
              </div>
              <div>
                <dt>Service email</dt>
                <dd>{preferences.email_service_messages ? "On" : "Off"}</dd>
              </div>
              <div>
                <dt>Marketing email</dt>
                <dd>{preferences.email_marketing ? "On" : "Off"}</dd>
              </div>
            </dl>
          ) : (
            <p className="settings-state-copy">
              {preferenceStatus === "unconfigured"
                ? "No record is simulated while Supabase is unconfigured."
                : "The preference record could not be read safely right now."}
            </p>
          )}
        </section>

        <section className="settings-card settings-preferences-card">
          <div className="settings-card-heading">
            <Languages aria-hidden="true" />
            <div>
              <h2>Workspace and email preferences</h2>
              <p>Changes are stored in your private account record.</p>
            </div>
          </div>
          {preferences ? (
            <PreferencesForm
              initial={{
                reducedMotion: preferences.reduced_motion,
                emailServiceMessages: preferences.email_service_messages,
                emailMarketing: preferences.email_marketing,
              }}
            />
          ) : (
            <p className="settings-state-copy">
              Preference changes are unavailable until the private record can be
              loaded.
            </p>
          )}
        </section>

        {uploadsEnabled ? (
          <PrivateDocumentUpload maxBytes={maxBytes} />
        ) : (
          <section className="settings-card">
            <div className="settings-card-heading">
              <ShieldAlert aria-hidden="true" />
              <div>
                <h2>Private evidence upload</h2>
                <p>Uploads are disabled or blocked by server configuration.</p>
              </div>
            </div>
            <p className="settings-state-copy">
              No local placeholder or public bucket is used as a fallback.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
