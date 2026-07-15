import { describe, expect, it } from "vitest";

import type { Candidate, FeatureVector } from "./index";
import { explainCandidate, rerankForDiversity, scoreCandidate } from "./index";

const strongFeatures: FeatureVector = {
  skillAlignment: 0.9,
  transferableSkillAlignment: 0.8,
  interestAlignment: 0.8,
  educationAlignment: 0.7,
  experienceAlignment: 0.75,
  languageReadiness: 0.7,
  timeFeasibility: 0.8,
  budgetFeasibility: 0.7,
  evidenceQuality: 1,
  dataFreshness: 1,
  skillGapSize: 0.2,
  pathwayRisk: 0.2,
};

function candidate(id: string, family = "technology"): Candidate {
  return {
    id,
    careerFamily: family,
    title: `Candidate ${id}`,
    features: strongFeatures,
    hardConstraintFailures: [],
    matchingSkills: ["analysis", "communication"],
    missingSkills: ["portfolio evidence"],
  };
}

describe("career recommendation baseline", () => {
  it("produces a bounded explainable score", () => {
    const scored = scoreCandidate(candidate("a"));
    expect(scored.score).toBeGreaterThan(0);
    expect(scored.score).toBeLessThanOrEqual(100);
    expect(scored.contributions).toHaveLength(12);
    expect(explainCandidate(scored).join(" ")).toContain("Matching skills");
  });

  it("fails hard constraints closed", () => {
    const blocked = candidate("blocked");
    blocked.hardConstraintFailures = ["Required evidence is missing"];
    expect(scoreCandidate(blocked).score).toBe(0);
  });

  it("introduces family diversity without inventing candidates", () => {
    const ranked = [
      scoreCandidate(candidate("a", "technology")),
      scoreCandidate(candidate("b", "technology")),
      scoreCandidate(candidate("c", "healthcare")),
    ];
    ranked[0]!.score = 90;
    ranked[1]!.score = 88;
    ranked[2]!.score = 84;
    expect(rerankForDiversity(ranked, 3).map((item) => item.id)).toEqual([
      "a",
      "c",
      "b",
    ]);
  });
});
