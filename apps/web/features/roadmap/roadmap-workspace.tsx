"use client";

import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDashed,
  Clock3,
  FileCheck2,
  Flag,
  LoaderCircle,
  LockKeyhole,
  Map as MapIcon,
  RefreshCw,
  Route,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import type {
  RoadmapProgressStatus,
  RoadmapStepView,
  RoadmapView,
} from "@/features/roadmap/types";

interface RoadmapWorkspaceProps {
  initialRoadmap: RoadmapView | null;
  profileReady: boolean;
}

const statusOptions: {
  value: RoadmapProgressStatus;
  label: string;
  icon: typeof Circle;
}[] = [
  { value: "not_started", label: "Not started", icon: Circle },
  { value: "in_progress", label: "In progress", icon: CircleDashed },
  { value: "completed", label: "Complete", icon: CheckCircle2 },
  { value: "blocked", label: "Blocked", icon: AlertTriangle },
];

const phaseLabels: Record<RoadmapStepView["phase"], string> = {
  direction: "Direction",
  capability: "Capability",
  proof: "Proof",
  opportunity: "Opportunity",
  transition: "Transition",
};

function evidenceLabel(status: RoadmapStepView["evidenceStatus"]): string {
  if (status === "verified") return "Official evidence reviewed";
  if (status === "framework") return "Official verification required";
  return "Built from your profile";
}

function stepWindow(step: RoadmapStepView): string {
  const start = Math.min(step.earliestStartDay, step.latestStartDay) + 1;
  const end = Math.max(step.earliestEndDay, step.latestEndDay);
  return start === end ? `Day ${end}` : `Days ${start}–${end}`;
}

export function RoadmapWorkspace({
  initialRoadmap,
  profileReady,
}: RoadmapWorkspaceProps) {
  const [roadmap, setRoadmap] = useState(initialRoadmap);
  const [generating, setGenerating] = useState(false);
  const [pendingStep, setPendingStep] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (initialRoadmap?.steps ?? []).map((step) => [step.id, step.note ?? ""]),
    ),
  );

  const completed = useMemo(
    () =>
      roadmap?.steps.filter((step) => step.progress === "completed").length ??
      0,
    [roadmap],
  );
  const progress = roadmap?.steps.length
    ? Math.round((completed / roadmap.steps.length) * 100)
    : 0;

  async function generateRoadmap() {
    setGenerating(true);
    setError("");
    try {
      const response = await fetch("/api/roadmaps", {
        method: "POST",
        headers: { accept: "application/json" },
        credentials: "same-origin",
      });
      const body = (await response.json()) as {
        roadmap?: RoadmapView;
        message?: string;
      };
      if (!response.ok || !body.roadmap) {
        throw new Error(body.message ?? "The roadmap could not be generated.");
      }
      setRoadmap(body.roadmap);
      setNotes(
        Object.fromEntries(
          body.roadmap.steps.map((step) => [step.id, step.note ?? ""]),
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The roadmap could not be generated.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function saveProgress(
    step: RoadmapStepView,
    status: RoadmapProgressStatus,
  ) {
    if (!roadmap) return;
    setPendingStep(step.id);
    setError("");
    try {
      const response = await fetch(
        `/api/roadmaps/${roadmap.id}/steps/${step.id}`,
        {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify({ status, note: notes[step.id] || null }),
        },
      );
      const body = (await response.json()) as {
        progress?: { status: RoadmapProgressStatus; note: string | null };
        message?: string;
      };
      if (!response.ok || !body.progress) {
        throw new Error(body.message ?? "Progress could not be saved.");
      }
      setRoadmap({
        ...roadmap,
        steps: roadmap.steps.map((item) =>
          item.id === step.id
            ? {
                ...item,
                progress: body.progress!.status,
                note: body.progress!.note,
              }
            : item,
        ),
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Progress could not be saved.",
      );
    } finally {
      setPendingStep(null);
    }
  }

  if (!profileReady) {
    return (
      <main className="roadmap-page roadmap-empty-page">
        <section className="roadmap-empty">
          <span className="roadmap-empty-icon" aria-hidden="true">
            <Route />
          </span>
          <span className="section-number">Career Roadmap</span>
          <h1>First, give the planner a reliable starting point.</h1>
          <p>
            Complete your Skill Passport with one goal, your current role,
            skills, time, budget, and exact country. The generator never fills
            missing information with guesses.
          </p>
          <Link className="button button-primary" href="/app/onboarding">
            Complete my Skill Passport <ArrowRight size={17} />
          </Link>
        </section>
      </main>
    );
  }

  if (!roadmap) {
    return (
      <main className="roadmap-page roadmap-empty-page">
        <section className="roadmap-empty">
          <span className="roadmap-empty-icon" aria-hidden="true">
            <MapIcon />
          </span>
          <span className="section-number">Career Roadmap</span>
          <h1>Turn your profile into an executable plan.</h1>
          <p>
            Generate a private, dependency-aware roadmap with realistic time
            ranges, parallel work, progress tracking, and explicit evidence
            boundaries.
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={generateRoadmap}
            disabled={generating}
          >
            {generating ? (
              <LoaderCircle className="spinner" size={17} />
            ) : (
              <Route size={17} />
            )}
            {generating ? "Building your roadmap…" : "Generate my roadmap"}
          </button>
          {error && (
            <p className="roadmap-error" role="alert">
              {error}
            </p>
          )}
          <div className="roadmap-privacy-note">
            <LockKeyhole size={16} aria-hidden="true" />
            Saved privately under your account. No eligibility or outcome is
            assumed.
          </div>
        </section>
      </main>
    );
  }

  const titleByKey = new Map(
    roadmap.steps.map((step) => [step.key, step.title]),
  );

  return (
    <main className="roadmap-page">
      <header className="roadmap-hero">
        <div className="roadmap-hero-copy">
          <div className="roadmap-eyebrow">
            <span>Career Roadmap</span>
            <span>Version {roadmap.version}</span>
            <span>{roadmap.jurisdiction}</span>
          </div>
          <h1>{roadmap.title}</h1>
          <p>{roadmap.subtitle}</p>
          <div className="roadmap-hero-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={generateRoadmap}
              disabled={generating}
            >
              {generating ? (
                <LoaderCircle className="spinner" size={16} />
              ) : (
                <RefreshCw size={16} />
              )}
              {generating ? "Creating new version…" : "Regenerate from profile"}
            </button>
            <Link className="roadmap-profile-link" href="/app/onboarding">
              Edit profile
            </Link>
          </div>
        </div>
        <div
          className="roadmap-progress-card"
          aria-label={`${progress}% complete`}
        >
          <div
            className="roadmap-progress-ring"
            style={
              { "--roadmap-progress": `${progress}%` } as React.CSSProperties
            }
          >
            <span>{progress}%</span>
          </div>
          <strong>
            {completed} of {roadmap.steps.length} steps complete
          </strong>
          <span>Progress is saved privately</span>
        </div>
      </header>

      {error && (
        <p className="roadmap-error" role="alert">
          {error}
        </p>
      )}

      <section className="roadmap-summary" aria-label="Roadmap summary">
        <article>
          <Clock3 aria-hidden="true" />
          <span>Realistic range</span>
          <strong>
            {roadmap.earliestCompletionDays}–{roadmap.latestCompletionDays} days
          </strong>
          <small>Your target is {roadmap.targetDays} days</small>
        </article>
        <article>
          <Flag aria-hidden="true" />
          <span>Planning jurisdiction</span>
          <strong>{roadmap.jurisdiction}</strong>
          <small>Country-specific boundary</small>
        </article>
        <article>
          <FileCheck2 aria-hidden="true" />
          <span>Evidence boundary</span>
          <strong>
            {roadmap.evidenceStatus === "verified"
              ? "Reviewed evidence"
              : "Framework only"}
          </strong>
          <small>No inferred legal eligibility</small>
        </article>
      </section>

      {(roadmap.warnings.length > 0 || !roadmap.feasible) && (
        <section
          className="roadmap-warning"
          aria-labelledby="roadmap-warning-title"
        >
          <AlertTriangle aria-hidden="true" />
          <div>
            <strong id="roadmap-warning-title">
              Plan with these limits in view
            </strong>
            <ul>
              {roadmap.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section
        className="roadmap-timeline"
        aria-labelledby="roadmap-steps-title"
      >
        <div className="roadmap-section-heading">
          <div>
            <span className="section-number">Your execution path</span>
            <h2 id="roadmap-steps-title">
              Every step has a reason and a dependency.
            </h2>
          </div>
          <p>
            Days are ranges, not promises. Parallel steps share overlapping
            windows; external decisions may extend them.
          </p>
        </div>

        <ol className="roadmap-step-list">
          {roadmap.steps.map((step) => (
            <li
              className={`roadmap-step roadmap-step-${step.progress}`}
              key={step.id}
            >
              <div className="roadmap-step-window">
                <span>{stepWindow(step)}</span>
                <small>
                  {step.minimumDays}–{step.maximumDays} day effort
                </small>
              </div>
              <div className="roadmap-step-rail" aria-hidden="true">
                <span>
                  {step.progress === "completed" ? (
                    <Check size={16} />
                  ) : (
                    step.sequence + 1
                  )}
                </span>
              </div>
              <article className="roadmap-step-card">
                <div className="roadmap-step-topline">
                  <div>
                    <span className="roadmap-phase">
                      {phaseLabels[step.phase]}
                    </span>
                    <h3>{step.title}</h3>
                  </div>
                  <div className="roadmap-step-badges">
                    <span
                      className={`roadmap-evidence roadmap-evidence-${step.evidenceStatus}`}
                    >
                      {evidenceLabel(step.evidenceStatus)}
                    </span>
                    {step.externalWait && <span>External timing</span>}
                  </div>
                </div>
                <p>{step.description}</p>
                <div className="roadmap-outcome">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>
                    <strong>Finish line</strong>
                    {step.outcome}
                  </span>
                </div>
                {step.dependencies.length > 0 && (
                  <div className="roadmap-dependencies">
                    <span>Starts after</span>
                    {step.dependencies.map((dependency) => (
                      <span key={dependency}>
                        {titleByKey.get(dependency) ?? dependency}
                      </span>
                    ))}
                  </div>
                )}
                <details className="roadmap-details">
                  <summary>
                    Checklist and private note <ChevronDown size={16} />
                  </summary>
                  <div className="roadmap-details-body">
                    <ul>
                      {step.checklist.map((item) => (
                        <li key={item}>
                          <Check size={14} aria-hidden="true" /> {item}
                        </li>
                      ))}
                    </ul>
                    <div className="roadmap-note-field">
                      <label htmlFor={`roadmap-note-${step.id}`}>
                        Private progress note
                      </label>
                      <textarea
                        id={`roadmap-note-${step.id}`}
                        value={notes[step.id] ?? ""}
                        maxLength={500}
                        rows={3}
                        placeholder="Record a blocker, decision, or next action."
                        onChange={(event) =>
                          setNotes((current) => ({
                            ...current,
                            [step.id]: event.target.value,
                          }))
                        }
                      />
                      <button
                        className="roadmap-note-save"
                        type="button"
                        disabled={pendingStep === step.id}
                        onClick={() => saveProgress(step, step.progress)}
                      >
                        {pendingStep === step.id ? (
                          <LoaderCircle className="spinner" size={13} />
                        ) : (
                          <Check size={13} />
                        )}
                        Save note
                      </button>
                    </div>
                  </div>
                </details>
                <div
                  className="roadmap-status"
                  aria-label={`Update ${step.title} status`}
                >
                  {statusOptions.map(({ value, label, icon: Icon }) => (
                    <button
                      type="button"
                      className={step.progress === value ? "is-active" : ""}
                      disabled={pendingStep === step.id}
                      aria-pressed={step.progress === value}
                      onClick={() => saveProgress(step, value)}
                      key={value}
                    >
                      {pendingStep === step.id && step.progress === value ? (
                        <LoaderCircle className="spinner" size={14} />
                      ) : (
                        <Icon size={14} aria-hidden="true" />
                      )}
                      {label}
                    </button>
                  ))}
                </div>
              </article>
            </li>
          ))}
        </ol>
      </section>

      <footer className="roadmap-integrity">
        <LockKeyhole size={18} aria-hidden="true" />
        <p>
          <strong>Built for decisions, not certainty.</strong> This version uses
          your saved profile and dependency rules. Any step marked “Official
          verification required” must be checked against the responsible current
          authority before you spend money, share sensitive documents, or act.
        </p>
      </footer>
    </main>
  );
}
