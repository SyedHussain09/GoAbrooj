import {
  ArrowRight,
  CircleAlert,
  Clock3,
  DatabaseZap,
  MessageSquareText,
  Route,
  ShieldCheck,
} from "lucide-react";

import { loadRoadmap } from "@/lib/roadmap/server";
import {
  createServerSupabaseClient,
  getAuthContext,
} from "@/lib/supabase/server";

export default async function DashboardPage() {
  const auth = await getAuthContext();
  const configured = auth.status === "authenticated";
  const supabase = configured ? await createServerSupabaseClient() : null;
  const [{ data: profile }, roadmap] = supabase
    ? await Promise.all([
        supabase
          .from("profiles")
          .select("display_name, onboarding_complete")
          .maybeSingle(),
        loadRoadmap(supabase),
      ])
    : [{ data: null }, null];
  const profileReady = Boolean(profile?.onboarding_complete);
  const completedSteps =
    roadmap?.steps.filter((step) => step.progress === "completed").length ?? 0;
  const nextHref = !profileReady ? "/app/onboarding" : "/app/roadmap";
  const nextLabel = !profileReady
    ? "Build your Skill Passport"
    : roadmap
      ? "Continue your roadmap"
      : "Generate your career roadmap";
  return (
    <main className="dashboard-page">
      <div className="app-heading">
        <div>
          <span className="section-number">Private planning workspace</span>
          <h1>Good decisions begin with a clear starting point.</h1>
        </div>
        <span className={`configuration-state ${configured ? "is-ready" : ""}`}>
          <span />
          {configured ? "Secure data connected" : "Secure setup required"}
        </span>
      </div>

      {!configured && (
        <section className="setup-notice" role="status">
          <DatabaseZap aria-hidden="true" />
          <div>
            <strong>Personalized features are safely paused.</strong>
            <p>
              The public product is available, but account data will not be
              simulated. Configure the Supabase publishable settings through a
              local environment or scoped Netlify variables to enable private
              profiles.
            </p>
          </div>
        </section>
      )}

      <section className="dashboard-grid">
        <article className="dashboard-primary">
          <span className="card-kicker">Next best action</span>
          <h2>{nextLabel}</h2>
          <p>
            {!profileReady
              ? "Choose one goal and add only the skills, experience, constraints, destination, budget, and timeline that decision needs."
              : roadmap
                ? `Version ${roadmap.version} is ready. Continue the next dependency, update a private note, or regenerate after your profile changes.`
                : "Your profile is ready. Turn it into realistic time ranges, parallel steps, progress tracking, and clear verification boundaries."}
          </p>
          <a className="button button-primary" href={nextHref}>
            {!profileReady
              ? "Start my profile"
              : roadmap
                ? "Open my roadmap"
                : "Generate my roadmap"}{" "}
            <ArrowRight size={17} />
          </a>
          <div className="privacy-mini">
            <ShieldCheck size={16} />
            <span>
              <strong>Privacy default</strong>No exact birth date, passport
              number, or government ID.
            </span>
          </div>
        </article>
        <article className="dashboard-card">
          <MessageSquareText />
          <span className="card-kicker">Career Desk</span>
          <strong>Work through a focused question</strong>
          <p>
            Plan skills, portfolios, interviews, and next steps without mixing
            in unsupported country claims.
          </p>
          <a className="dashboard-card-link" href="/app/assistant">
            Open Career Desk <ArrowRight size={14} />
          </a>
        </article>
        <article className="dashboard-card">
          <Route />
          <span className="card-kicker">Roadmap</span>
          <strong>
            {roadmap
              ? `${completedSteps} of ${roadmap.steps.length} complete`
              : "No active roadmap"}
          </strong>
          <p>
            {roadmap
              ? `Version ${roadmap.version} · ${roadmap.earliestCompletionDays}–${roadmap.latestCompletionDays} day range.`
              : "Dependencies and time ranges appear after your profile is complete."}
          </p>
        </article>
        <article className="dashboard-card">
          <Clock3 />
          <span className="card-kicker">Source monitoring</span>
          <strong>Country pack gated</strong>
          <p>
            India and UAE remain in validation until their review gates pass.
          </p>
        </article>
      </section>

      <section className="dashboard-integrity">
        <CircleAlert size={18} aria-hidden="true" />
        <p>
          <strong>What “verified” means here:</strong> the source, jurisdiction,
          version, and publication state passed policy checks. It never means a
          job, recruiter, visa, admission, or result is guaranteed.
        </p>
      </section>
    </main>
  );
}
