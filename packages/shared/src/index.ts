export const SUPPORTED_LAUNCH_COUNTRIES = ["IN", "AE"] as const;

export type LaunchCountryCode = (typeof SUPPORTED_LAUNCH_COUNTRIES)[number];
export type EvidenceStatus =
  "verified" | "partial" | "insufficient" | "conflicting";
export type Confidence = "high" | "medium" | "low";
export type SourceTier = "A" | "B" | "C" | "D" | "E";

export const GOAL_MODES = [
  "career-india",
  "work-abroad",
  "study-abroad",
  "career-change",
  "skills-to-job",
  "compare-countries",
  "improve-resume",
  "verify-opportunity",
  "learn-skills",
  "ai-career-tools",
] as const;

export type GoalMode = (typeof GOAL_MODES)[number];

export type Result<T, E extends string = string> =
  { ok: true; value: T } | { ok: false; error: E; message: string };
