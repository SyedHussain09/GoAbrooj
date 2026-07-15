import type { Metadata } from "next";

import { ContentPage } from "@/components/content-page";

export const metadata: Metadata = {
  title: "How GoAbrooj Career Roadmaps Work",
  description:
    "See how GoAbrooj turns a real profile, reviewed evidence, explainable ranking, and dependencies into an inspectable career roadmap.",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return (
    <ContentPage
      eyebrow="Product flow"
      title="From a real profile to a roadmap you can inspect."
      intro="GoAbrooj combines deterministic rules, explainable ranking, reviewed evidence, and versioned planning. Model-assisted writing is optional and never becomes the source of truth."
    >
      <h2>1. Choose the decision you are making</h2>
      <p>
        The onboarding flow changes for work abroad, study, career change,
        resume improvement, opportunity checks, and other goals. It asks only
        for fields needed for that decision.
      </p>
      <h2>2. Build a Skill Passport</h2>
      <p>
        Skills, education, experience, interests, language readiness, time,
        budget, and relocation constraints become structured features. Protected
        traits are not recommendation features.
      </p>
      <h2>3. Retrieve the right evidence</h2>
      <p>
        Evidence is filtered by origin, destination, jurisdiction, goal,
        occupation, date, tier, language, freshness, and publication state. It
        never treats Europe or the Gulf as one legal route.
      </p>
      <h2>4. Compare possible fits</h2>
      <p>
        The launch ranker uses documented provisional weights, hard constraints,
        diversity reranking, and actual feature contributions. A trained model
        is promoted only after lawful outcome data and evaluation exist.
      </p>
      <h2>5. Build a dependency-aware roadmap</h2>
      <p>
        Roadmap steps form a DAG with duration ranges, prerequisites, parallel
        work, external waits, evidence, completion criteria, and alternatives.
        Official processing periods are never shortened to fit a preferred date.
      </p>
      <div className="notice notice-info">
        <strong>Degraded mode is intentional.</strong>
        <p>
          If evidence or an optional model provider is unavailable, GoAbrooj
          keeps deterministic planning available and labels what it cannot
          verify.
        </p>
      </div>
    </ContentPage>
  );
}
