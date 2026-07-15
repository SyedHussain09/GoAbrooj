"use client";

import { FormEvent, useState } from "react";
import {
  ArrowRight,
  Check,
  CircleAlert,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

import type { CoachResult } from "@/lib/ai/coach-contract";

const suggestions = [
  "Help me plan a transition into product operations",
  "Turn my current experience into a stronger portfolio plan",
  "Create a practical interview-preparation routine",
] as const;

type CoachState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "complete"; result: CoachResult; limitations: string }
  | { status: "error"; message: string; consentRequired?: boolean };

export function CareerCoach() {
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<CoachState>({ status: "idle" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ status: "loading" });
    try {
      const response = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const payload = (await response.json()) as {
        status?: string;
        message?: string;
        result?: CoachResult;
        limitations?: string;
      };
      if (response.ok && payload.result && payload.limitations) {
        setState({
          status: "complete",
          result: payload.result,
          limitations: payload.limitations,
        });
        return;
      }
      setState({
        status: "error",
        message: payload.message ?? "The coach could not complete safely.",
        consentRequired: response.status === 403,
      });
    } catch {
      setState({
        status: "error",
        message: "The coach is temporarily unavailable. Try again shortly.",
      });
    }
  }

  return (
    <div className="coach-workspace">
      <section className="coach-intro">
        <span className="section-number">Private career planning</span>
        <h1>Think through your next career move.</h1>
        <p>
          Use the Career Desk for skills, portfolio, resume, interview, and
          execution planning. Country rules and eligibility stay in the separate
          evidence system.
        </p>
        <div className="coach-boundary">
          <ShieldCheck size={17} />
          <span>
            <strong>Protected boundary</strong>
            No visa, legal, licensing, admission, fee, or outcome claims.
          </span>
        </div>
      </section>

      <section className="coach-panel">
        <div className="coach-panel-topline">
          <div>
            <span>
              <strong>Career Desk</strong>
              <small>Private question · practical response</small>
            </span>
          </div>
          <span className="coach-live-status">Optional model processing</span>
        </div>

        <form onSubmit={submit}>
          <label htmlFor="coach-question">
            What are you trying to decide or improve?
          </label>
          <textarea
            id="coach-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            minLength={8}
            maxLength={1000}
            required
            placeholder="Example: I work in customer operations and want to move into product operations. Help me identify transferable skills and a 6-week proof-building plan."
          />
          <div className="coach-form-footer">
            <span>{question.length}/1000</span>
            <button type="submit" disabled={state.status === "loading"}>
              {state.status === "loading" ? (
                <>
                  <LoaderCircle className="coach-spinner" size={16} /> Preparing
                  a response…
                </>
              ) : (
                <>
                  Ask Career Desk <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </form>

        {state.status === "idle" && (
          <div className="coach-suggestions">
            <span>Try a useful starting point</span>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setQuestion(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {state.status === "error" && (
          <div className="coach-error" role="status">
            <CircleAlert size={18} />
            <div>
              <strong>Coach paused</strong>
              <p>{state.message}</p>
              {state.consentRequired && (
                <Link href="/app/onboarding">Review optional processing</Link>
              )}
            </div>
          </div>
        )}

        {state.status === "complete" && (
          <div className="coach-result" aria-live="polite">
            <div className="coach-answer">
              <span>Working plan</span>
              <p>{state.result.summary}</p>
            </div>
            <div className="coach-action-list">
              <strong>Recommended actions</strong>
              <ol>
                {state.result.actions.map((action) => (
                  <li key={action}>
                    <span>
                      <Check size={13} />
                    </span>
                    {action}
                  </li>
                ))}
              </ol>
            </div>
            {state.result.assumptions.length > 0 && (
              <div className="coach-assumptions">
                <strong>Assumptions to check</strong>
                <ul>
                  {state.result.assumptions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {state.result.boundary && (
              <p className="coach-result-boundary">{state.result.boundary}</p>
            )}
            <small>{state.limitations}</small>
          </div>
        )}
      </section>
    </div>
  );
}
