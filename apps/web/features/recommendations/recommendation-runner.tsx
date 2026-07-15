"use client";

import {
  CircleAlert,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface ReadinessResponse {
  status: "insufficient_evidence" | "profile_required";
  jurisdiction: string | null;
  asOf: string;
  evidenceStatus: "insufficient";
  message: string;
  blockingReasons: string[];
  nextActions: string[];
}

export function RecommendationRunner() {
  const [result, setResult] = useState<ReadinessResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [transportError, setTransportError] = useState("");

  async function checkReadiness() {
    setLoading(true);
    setTransportError("");
    try {
      const response = await fetch("/api/recommendations/run", {
        method: "POST",
        headers: { accept: "application/json" },
      });
      const body = (await response.json()) as ReadinessResponse;
      if (!body.message || !Array.isArray(body.blockingReasons)) {
        throw new Error("The evidence response was incomplete.");
      }
      setResult(body);
    } catch {
      setTransportError(
        "The evidence check could not be completed. No recommendation was generated.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      className="recommendation-runner"
      aria-labelledby="readiness-title"
    >
      <div className="readiness-heading">
        <div>
          <span className="section-number">Evidence readiness</span>
          <h1 id="readiness-title">Generate only what can be defended.</h1>
          <p>
            This check inspects your exact destination and the publication state
            of its country pack. It will return no score when verified evidence
            or evaluation is incomplete.
          </p>
        </div>
        <ShieldCheck size={38} aria-hidden="true" />
      </div>

      <button
        type="button"
        className="button button-primary"
        onClick={checkReadiness}
        disabled={loading}
      >
        {loading ? (
          <LoaderCircle className="spinner" size={17} />
        ) : (
          <RefreshCw size={17} />
        )}
        {loading ? "Checking approved evidence…" : "Check possible paths"}
      </button>

      {transportError && (
        <p className="field-error" role="alert">
          {transportError}
        </p>
      )}

      {result && (
        <div className="evidence-stop" role="status">
          <div className="evidence-stop-title">
            <CircleAlert size={20} aria-hidden="true" />
            <div>
              <strong>{result.message}</strong>
              <span>
                {result.jurisdiction ?? "No jurisdiction"} · Checked{" "}
                {new Date(result.asOf).toLocaleString()}
              </span>
            </div>
          </div>
          <h2>Why the system stopped</h2>
          <ul>
            {result.blockingReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <h2>Safe next actions</h2>
          <ul>
            {result.nextActions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
          <Link href="/official-sources">Review official-source policy</Link>
        </div>
      )}
    </section>
  );
}
