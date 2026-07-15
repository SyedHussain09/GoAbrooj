export type RoadmapProgressStatus =
  "not_started" | "in_progress" | "completed" | "blocked";

export type RoadmapEvidenceStatus = "profile_based" | "framework" | "verified";

export interface RoadmapStepView {
  id: string;
  key: string;
  sequence: number;
  phase: "direction" | "capability" | "proof" | "opportunity" | "transition";
  title: string;
  description: string;
  outcome: string;
  checklist: string[];
  minimumDays: number;
  maximumDays: number;
  earliestStartDay: number;
  earliestEndDay: number;
  latestStartDay: number;
  latestEndDay: number;
  dependencies: string[];
  externalWait: boolean;
  evidenceStatus: RoadmapEvidenceStatus;
  progress: RoadmapProgressStatus;
  note: string | null;
}

export interface RoadmapView {
  id: string;
  version: number;
  title: string;
  subtitle: string;
  jurisdiction: string;
  targetDays: number;
  earliestCompletionDays: number;
  latestCompletionDays: number;
  feasible: boolean;
  evidenceStatus: RoadmapEvidenceStatus;
  warnings: string[];
  generatorVersion: string;
  createdAt: string;
  steps: RoadmapStepView[];
}
