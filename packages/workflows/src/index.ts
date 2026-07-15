import type { GoalMode } from "@goabrooj/shared";

export interface TimelineStep {
  id: string;
  title: string;
  minimumDays: number;
  maximumDays: number;
  dependencies: string[];
  externalWait: boolean;
}

export interface TimelinePlan {
  orderedStepIds: string[];
  earliestCompletionDays: number;
  latestCompletionDays: number;
  stepWindows: Record<string, TimelineWindow>;
  feasible: boolean;
  warnings: string[];
}

export interface TimelineWindow {
  earliestStartDay: number;
  earliestEndDay: number;
  latestStartDay: number;
  latestEndDay: number;
}

export function planTimeline(
  steps: TimelineStep[],
  targetDays: number,
): TimelinePlan {
  const byId = new Map(steps.map((step) => [step.id, step]));
  if (byId.size !== steps.length)
    throw new Error("Roadmap step IDs must be unique.");
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const orderedStepIds: string[] = [];

  function visit(id: string): void {
    if (visiting.has(id))
      throw new Error("Roadmap dependencies must form a DAG.");
    if (visited.has(id)) return;
    const step = byId.get(id);
    if (!step) throw new Error(`Unknown dependency: ${id}`);
    visiting.add(id);
    step.dependencies.forEach(visit);
    visiting.delete(id);
    visited.add(id);
    orderedStepIds.push(id);
  }

  steps.forEach((step) => visit(step.id));

  const earliest = new Map<string, number>();
  const latest = new Map<string, number>();
  const stepWindows: Record<string, TimelineWindow> = {};
  for (const id of orderedStepIds) {
    const step = byId.get(id)!;
    const prerequisiteMinimum = Math.max(
      0,
      ...step.dependencies.map((dependency) => earliest.get(dependency) ?? 0),
    );
    const prerequisiteMaximum = Math.max(
      0,
      ...step.dependencies.map((dependency) => latest.get(dependency) ?? 0),
    );
    earliest.set(id, prerequisiteMinimum + Math.max(0, step.minimumDays));
    latest.set(
      id,
      prerequisiteMaximum + Math.max(step.minimumDays, step.maximumDays),
    );
    stepWindows[id] = {
      earliestStartDay: prerequisiteMinimum,
      earliestEndDay: earliest.get(id)!,
      latestStartDay: prerequisiteMaximum,
      latestEndDay: latest.get(id)!,
    };
  }

  const earliestCompletionDays = Math.max(0, ...earliest.values());
  const latestCompletionDays = Math.max(0, ...latest.values());
  const warnings: string[] = [];
  if (targetDays < earliestCompletionDays) {
    warnings.push(
      `The selected ${targetDays}-day target is shorter than the earliest dependency-based estimate of ${earliestCompletionDays} days.`,
    );
  }
  if (steps.some((step) => step.externalWait)) {
    warnings.push(
      "External processing periods cannot be shortened by GoAbrooj.",
    );
  }

  return {
    orderedStepIds,
    earliestCompletionDays,
    latestCompletionDays,
    stepWindows,
    feasible: targetDays >= earliestCompletionDays,
    warnings,
  };
}

export type RoadmapEvidenceStatus = "profile_based" | "framework" | "verified";

export type RoadmapPhase =
  "direction" | "capability" | "proof" | "opportunity" | "transition";

export interface RoadmapGenerationInput {
  goalMode: GoalMode;
  currentRole: string;
  targetRole?: string | null;
  skills: readonly string[];
  budgetRange: "minimal" | "moderate" | "flexible" | "unknown";
  weeklyLearningHours: number;
  timelineDays: number;
  originCountry: string;
  destinationCountry?: string | null;
  countryPackPublished: boolean;
}

export interface GeneratedRoadmapStep extends TimelineStep {
  phase: RoadmapPhase;
  description: string;
  outcome: string;
  checklist: string[];
  evidenceStatus: RoadmapEvidenceStatus;
}

export interface GeneratedRoadmap {
  generatorVersion: "roadmap-rules-v1";
  title: string;
  subtitle: string;
  jurisdiction: string;
  targetDays: number;
  weeklyLearningHours: number;
  evidenceStatus: RoadmapEvidenceStatus;
  steps: GeneratedRoadmapStep[];
  timeline: TimelinePlan;
}

const mobilityModes = new Set<GoalMode>([
  "work-abroad",
  "study-abroad",
  "compare-countries",
]);

function goalLabel(mode: GoalMode): string {
  const labels: Record<GoalMode, string> = {
    "career-india": "career growth in India",
    "work-abroad": "an international work move",
    "study-abroad": "an international study move",
    "career-change": "a confident career change",
    "skills-to-job": "turning skills into a job",
    "compare-countries": "a country-by-country decision",
    "improve-resume": "a stronger evidence-led profile",
    "verify-opportunity": "a safer opportunity decision",
    "learn-skills": "a focused skill-building plan",
    "ai-career-tools": "practical digital career capability",
  };
  return labels[mode];
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, Math.round(value)));
}

export function generateSmartRoadmap(
  input: RoadmapGenerationInput,
): GeneratedRoadmap {
  if (!input.currentRole.trim()) throw new Error("A current role is required.");
  if (!Number.isInteger(input.timelineDays) || input.timelineDays < 7) {
    throw new Error("The roadmap target must be at least seven days.");
  }
  if (
    !Number.isInteger(input.weeklyLearningHours) ||
    input.weeklyLearningHours < 0 ||
    input.weeklyLearningHours > 80
  ) {
    throw new Error("Weekly learning hours are outside policy.");
  }

  const isMobility = mobilityModes.has(input.goalMode);
  const isStudy = input.goalMode === "study-abroad";
  const jurisdiction = isMobility
    ? (input.destinationCountry ?? input.originCountry)
    : input.originCountry;
  const target =
    input.targetRole?.trim() ||
    (isStudy ? "the right study route" : goalLabel(input.goalMode));
  const learningDays = clamp(
    42 - input.weeklyLearningHours * 2 - Math.min(input.skills.length, 6),
    14,
    42,
  );
  const proofDays = clamp(18 - Math.min(input.skills.length, 6), 8, 18);
  const applicationDays = input.budgetRange === "minimal" ? 21 : 14;
  // A published country pack is necessary but not sufficient to call a
  // personalized roadmap step verified. Verification also requires the exact
  // current fact/source versions to be attached to that step.
  const frameworkStatus: RoadmapEvidenceStatus = "framework";

  const steps: GeneratedRoadmapStep[] = [
    {
      id: "direction",
      phase: "direction",
      title: isStudy ? "Define the study outcome" : "Lock the target outcome",
      description: `Turn ${target} into a specific outcome, constraints, and success measure before spending time or money.`,
      outcome: "A one-page decision brief with a clear target and boundaries.",
      checklist: [
        "Write the target outcome in one sentence",
        "Record budget, location, and timeline boundaries",
        "Choose the evidence that will prove progress",
      ],
      minimumDays: 2,
      maximumDays: 3,
      dependencies: [],
      externalWait: false,
      evidenceStatus: "profile_based",
    },
    {
      id: "research",
      phase: "direction",
      title: isMobility
        ? "Build an official-source decision map"
        : "Map the real opportunity landscape",
      description: isMobility
        ? `List the exact ${jurisdiction} authorities, institutions, or employers that must confirm every high-risk requirement.`
        : "Define the roles, employers, learning routes, and proof standards worth investigating.",
      outcome:
        "A shortlist with explicit verification questions and no assumed eligibility.",
      checklist: [
        "Separate official sources from advice and marketing",
        "Record every unresolved eligibility question",
        "Reject any route that cannot be independently verified",
      ],
      minimumDays: 3,
      maximumDays: 7,
      dependencies: ["direction"],
      externalWait: false,
      evidenceStatus: isMobility ? frameworkStatus : "profile_based",
    },
    {
      id: "capability",
      phase: "capability",
      title: isStudy
        ? "Close entry-readiness gaps"
        : "Run a focused skill sprint",
      description: `Use ${input.weeklyLearningHours} planned learning hours each week to close only the gaps tied to ${target}.`,
      outcome:
        "Demonstrable improvement in the smallest set of priority capabilities.",
      checklist: [
        "Choose no more than three priority gaps",
        "Schedule weekly practice blocks",
        "Define a measurable proof task for every gap",
      ],
      minimumDays: learningDays,
      maximumDays: learningDays + 14,
      dependencies: ["direction"],
      externalWait: false,
      evidenceStatus: "profile_based",
    },
    {
      id: "proof",
      phase: "proof",
      title: isStudy ? "Prepare academic evidence" : "Build proof, not claims",
      description: isStudy
        ? "Organize academic records, projects, statements, and references around the intended outcome."
        : "Turn existing and newly practised skills into concise, reviewable work samples and achievement evidence.",
      outcome: isStudy
        ? "A complete, internally consistent evidence pack."
        : "Two or three role-relevant proof assets with context and measurable outcomes.",
      checklist: [
        "Remove unsupported or exaggerated claims",
        "Use consistent dates and role descriptions",
        "Ask one trusted reviewer to challenge the evidence",
      ],
      minimumDays: proofDays,
      maximumDays: proofDays + 7,
      dependencies: ["capability"],
      externalWait: false,
      evidenceStatus: "profile_based",
    },
    {
      id: "documents",
      phase: "proof",
      title: "Create a decision-ready document set",
      description:
        "Prepare tailored application documents while keeping identity and sensitive records out of unnecessary systems.",
      outcome:
        "A consistent master profile plus tailored, quality-checked variants.",
      checklist: [
        "Create a factual master resume or academic profile",
        "Prepare a reusable tailoring checklist",
        "Keep sensitive identity documents private until legitimately required",
      ],
      minimumDays: 5,
      maximumDays: 12,
      dependencies: ["direction"],
      externalWait: false,
      evidenceStatus: "profile_based",
    },
  ];

  if (isMobility) {
    steps.push({
      id: "route-verification",
      phase: "proof",
      title: isStudy
        ? "Verify admissions and mobility requirements"
        : "Verify the official work route",
      description: `Confirm every ${jurisdiction} requirement directly with the responsible authority before payment, document release, or travel decisions.`,
      outcome:
        "A dated requirement checklist linked to the responsible official sources.",
      checklist: [
        "Confirm the exact route and responsible authority",
        "Record fees and requirements only from current official sources",
        "Escalate conflicting or unclear information for human review",
      ],
      minimumDays: 3,
      maximumDays: 10,
      dependencies: ["research"],
      externalWait: false,
      evidenceStatus: frameworkStatus,
    });
  }

  steps.push(
    {
      id: "applications",
      phase: "opportunity",
      title: isStudy
        ? "Submit a quality application batch"
        : "Run a targeted opportunity sprint",
      description: isStudy
        ? "Submit a small, quality-controlled batch and track every requirement, deadline, and response."
        : "Prioritize verified employers or opportunities and tailor each approach using the evidence pack.",
      outcome:
        "A tracked pipeline with quality checks, next dates, and no duplicate effort.",
      checklist: [
        "Use explicit selection criteria",
        "Tailor evidence to each opportunity",
        "Record submission, response, and follow-up dates",
      ],
      minimumDays: applicationDays,
      maximumDays: applicationDays + 14,
      dependencies: [
        "proof",
        "documents",
        ...(isMobility ? ["route-verification"] : ["research"]),
      ],
      externalWait: true,
      evidenceStatus: isMobility ? frameworkStatus : "profile_based",
    },
    {
      id: "assessment",
      phase: "opportunity",
      title: isStudy
        ? "Evaluate decisions and conditions"
        : "Prepare, interview, and verify",
      description: isStudy
        ? "Compare decisions, conditions, total costs, timelines, and official next steps before accepting."
        : "Prepare evidence-led stories, complete assessments, and independently verify every offer or intermediary.",
      outcome: "A defensible decision record rather than a rushed yes or no.",
      checklist: [
        "Prepare examples tied to the target outcome",
        "Verify the organization and communication channel",
        "Do not pay or share sensitive data on an unverified request",
      ],
      minimumDays: 10,
      maximumDays: 30,
      dependencies: ["applications"],
      externalWait: true,
      evidenceStatus: isMobility ? frameworkStatus : "profile_based",
    },
  );

  if (isMobility) {
    steps.push({
      id: "transition",
      phase: "transition",
      title: "Complete only verified transition steps",
      description: `Proceed with official ${jurisdiction} post-decision steps only after the offer or admission, responsible party, and current requirements are independently confirmed.`,
      outcome:
        "A documented go/no-go decision with official checkpoints and contingency actions.",
      checklist: [
        "Recheck the official process immediately before action",
        "Keep copies of decisions, receipts, and verified contacts",
        "Maintain a fallback plan for delay or refusal",
      ],
      minimumDays: 14,
      maximumDays: 60,
      dependencies: ["assessment"],
      externalWait: true,
      evidenceStatus: frameworkStatus,
    });
  }

  const timeline = planTimeline(steps, input.timelineDays);
  if (isMobility) {
    timeline.warnings.push(
      input.countryPackPublished
        ? "Country-pack publication does not by itself verify this personalized route; recheck the current responsible authority before acting."
        : "This country pack is not published; all mobility requirements remain a planning framework until official evidence passes review.",
    );
  }
  return {
    generatorVersion: "roadmap-rules-v1",
    title: `Your roadmap to ${goalLabel(input.goalMode)}`,
    subtitle: `${steps.length} dependency-aware steps shaped around ${input.currentRole.trim()}, ${input.weeklyLearningHours} learning hours per week, and a ${input.timelineDays}-day target.`,
    jurisdiction,
    targetDays: input.timelineDays,
    weeklyLearningHours: input.weeklyLearningHours,
    evidenceStatus: isMobility ? frameworkStatus : "profile_based",
    steps: timeline.orderedStepIds.map((id) =>
      steps.find((step) => step.id === id)!,
    ),
    timeline,
  };
}
