import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  RoadmapEvidenceStatus,
  RoadmapProgressStatus,
  RoadmapStepView,
  RoadmapView,
} from "@/features/roadmap/types";

interface RoadmapRow {
  id: string;
  version_number: number;
  title: string;
  subtitle: string;
  jurisdiction_code: string;
  target_days: number;
  earliest_completion_days: number;
  latest_completion_days: number;
  feasible: boolean;
  evidence_status: RoadmapEvidenceStatus;
  warnings: string[];
  generator_version: string;
  created_at: string;
}

interface StepRow {
  id: string;
  roadmap_id: string;
  step_key: string;
  sequence: number;
  phase: RoadmapStepView["phase"];
  title: string;
  description: string;
  outcome: string;
  checklist: string[];
  minimum_days: number;
  maximum_days: number;
  earliest_start_day: number;
  earliest_end_day: number;
  latest_start_day: number;
  latest_end_day: number;
  dependencies: string[];
  external_wait: boolean;
  evidence_status: RoadmapEvidenceStatus;
}

interface ProgressRow {
  step_id: string;
  status: RoadmapProgressStatus;
  note: string | null;
}

export async function loadRoadmap(
  client: SupabaseClient,
  roadmapId?: string,
): Promise<RoadmapView | null> {
  let roadmapQuery = client
    .from("roadmap_versions")
    .select(
      "id, version_number, title, subtitle, jurisdiction_code, target_days, earliest_completion_days, latest_completion_days, feasible, evidence_status, warnings, generator_version, created_at",
    );
  roadmapQuery = roadmapId
    ? roadmapQuery.eq("id", roadmapId)
    : roadmapQuery.eq("status", "active").order("created_at", {
        ascending: false,
      });
  const { data: rawRoadmap, error: roadmapError } = await roadmapQuery
    .limit(1)
    .maybeSingle();
  if (roadmapError) throw new Error("Roadmap could not be loaded.");
  if (!rawRoadmap) return null;
  const roadmap = rawRoadmap as RoadmapRow;

  const [
    { data: rawSteps, error: stepError },
    { data: rawProgress, error: progressError },
  ] = await Promise.all([
    client
      .from("roadmap_steps")
      .select(
        "id, roadmap_id, step_key, sequence, phase, title, description, outcome, checklist, minimum_days, maximum_days, earliest_start_day, earliest_end_day, latest_start_day, latest_end_day, dependencies, external_wait, evidence_status",
      )
      .eq("roadmap_id", roadmap.id)
      .order("sequence"),
    client
      .from("roadmap_step_progress")
      .select("step_id, status, note")
      .eq("roadmap_id", roadmap.id),
  ]);
  if (stepError || progressError)
    throw new Error("Roadmap steps could not be loaded.");

  const progressByStep = new Map(
    ((rawProgress ?? []) as ProgressRow[]).map((progress) => [
      progress.step_id,
      progress,
    ]),
  );
  const steps = ((rawSteps ?? []) as StepRow[]).map((step) => {
    const progress = progressByStep.get(step.id);
    return {
      id: step.id,
      key: step.step_key,
      sequence: step.sequence,
      phase: step.phase,
      title: step.title,
      description: step.description,
      outcome: step.outcome,
      checklist: step.checklist,
      minimumDays: step.minimum_days,
      maximumDays: step.maximum_days,
      earliestStartDay: step.earliest_start_day,
      earliestEndDay: step.earliest_end_day,
      latestStartDay: step.latest_start_day,
      latestEndDay: step.latest_end_day,
      dependencies: step.dependencies,
      externalWait: step.external_wait,
      evidenceStatus: step.evidence_status,
      progress: progress?.status ?? "not_started",
      note: progress?.note ?? null,
    } satisfies RoadmapStepView;
  });

  return {
    id: roadmap.id,
    version: roadmap.version_number,
    title: roadmap.title,
    subtitle: roadmap.subtitle,
    jurisdiction: roadmap.jurisdiction_code,
    targetDays: roadmap.target_days,
    earliestCompletionDays: roadmap.earliest_completion_days,
    latestCompletionDays: roadmap.latest_completion_days,
    feasible: roadmap.feasible,
    evidenceStatus: roadmap.evidence_status,
    warnings: roadmap.warnings,
    generatorVersion: roadmap.generator_version,
    createdAt: roadmap.created_at,
    steps,
  };
}
