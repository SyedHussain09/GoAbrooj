export type FeatureName =
  | "skillAlignment"
  | "transferableSkillAlignment"
  | "interestAlignment"
  | "educationAlignment"
  | "experienceAlignment"
  | "languageReadiness"
  | "timeFeasibility"
  | "budgetFeasibility"
  | "evidenceQuality"
  | "dataFreshness"
  | "skillGapSize"
  | "pathwayRisk";

export type FeatureVector = Record<FeatureName, number>;
export type FeatureWeights = Record<FeatureName, number>;

export const FEATURE_VERSION = "career-fit-v1";
export const PROVISIONAL_WEIGHT_VERSION = "provisional-2026-07-14";

export const PROVISIONAL_WEIGHTS: FeatureWeights = {
  skillAlignment: 0.2,
  transferableSkillAlignment: 0.1,
  interestAlignment: 0.1,
  educationAlignment: 0.08,
  experienceAlignment: 0.1,
  languageReadiness: 0.08,
  timeFeasibility: 0.08,
  budgetFeasibility: 0.06,
  evidenceQuality: 0.08,
  dataFreshness: 0.05,
  skillGapSize: -0.04,
  pathwayRisk: -0.05,
};

export interface Candidate {
  id: string;
  careerFamily: string;
  title: string;
  features: FeatureVector;
  hardConstraintFailures: string[];
  matchingSkills: string[];
  missingSkills: string[];
}

export interface FeatureContribution {
  feature: FeatureName;
  normalizedValue: number;
  weight: number;
  contribution: number;
}

export interface ScoredCandidate extends Candidate {
  eligible: boolean;
  score: number;
  contributions: FeatureContribution[];
  featureVersion: string;
  weightVersion: string;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

export function scoreCandidate(
  candidate: Candidate,
  weights: FeatureWeights = PROVISIONAL_WEIGHTS,
): ScoredCandidate {
  const contributions = (Object.keys(weights) as FeatureName[]).map(
    (feature) => {
      const normalizedValue = clamp01(candidate.features[feature]);
      const weight = weights[feature];
      return {
        feature,
        normalizedValue,
        weight,
        contribution: normalizedValue * weight,
      };
    },
  );
  const rawScore = contributions.reduce(
    (total, item) => total + item.contribution,
    0,
  );
  const eligible = candidate.hardConstraintFailures.length === 0;

  return {
    ...candidate,
    eligible,
    score: eligible ? Math.round(clamp01(rawScore) * 1000) / 10 : 0,
    contributions: contributions.sort(
      (left, right) => right.contribution - left.contribution,
    ),
    featureVersion: FEATURE_VERSION,
    weightVersion: PROVISIONAL_WEIGHT_VERSION,
  };
}

export function rerankForDiversity(
  candidates: ScoredCandidate[],
  limit: number,
  repeatedFamilyPenalty = 12,
): ScoredCandidate[] {
  const remaining = [...candidates.filter((candidate) => candidate.eligible)];
  const selected: ScoredCandidate[] = [];
  const familyCounts = new Map<string, number>();

  while (remaining.length > 0 && selected.length < limit) {
    remaining.sort((left, right) => {
      const leftAdjusted =
        left.score -
        (familyCounts.get(left.careerFamily) ?? 0) * repeatedFamilyPenalty;
      const rightAdjusted =
        right.score -
        (familyCounts.get(right.careerFamily) ?? 0) * repeatedFamilyPenalty;
      return rightAdjusted - leftAdjusted || left.id.localeCompare(right.id);
    });
    const selectedCandidate = remaining.shift();
    if (!selectedCandidate) break;
    selected.push(selectedCandidate);
    familyCounts.set(
      selectedCandidate.careerFamily,
      (familyCounts.get(selectedCandidate.careerFamily) ?? 0) + 1,
    );
  }

  return selected;
}

export function explainCandidate(candidate: ScoredCandidate): string[] {
  if (!candidate.eligible) {
    return candidate.hardConstraintFailures.map(
      (failure) => `Constraint: ${failure}`,
    );
  }
  const strongest = candidate.contributions
    .filter((item) => item.contribution > 0)
    .slice(0, 3);
  const explanations = strongest.map(
    (item) =>
      `${item.feature} contributed ${(item.contribution * 100).toFixed(1)} points.`,
  );
  if (candidate.matchingSkills.length > 0) {
    explanations.push(
      `Matching skills: ${candidate.matchingSkills.slice(0, 5).join(", ")}.`,
    );
  }
  if (candidate.missingSkills.length > 0) {
    explanations.push(
      `Skills to validate or build: ${candidate.missingSkills.slice(0, 5).join(", ")}.`,
    );
  }
  return explanations;
}
