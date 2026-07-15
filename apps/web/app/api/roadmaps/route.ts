import { NextResponse } from "next/server";

import { generateSmartRoadmap } from "@goabrooj/workflows";

import { loadRoadmap } from "@/lib/roadmap/server";
import {
  isSameOriginMutation,
  privateNoStoreHeaders,
} from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function reply(message: string, status: number) {
  return NextResponse.json(
    { message },
    { status, headers: privateNoStoreHeaders() },
  );
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return reply("The roadmap request origin was rejected.", 403);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return reply("Secure roadmap storage is unavailable.", 503);

  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") {
    return reply("Your secure session has expired. Sign in again.", 401);
  }

  const [
    { data: profile, error: profileError },
    { data: goal, error: goalError },
    { data: mobilityGoal, error: mobilityError },
    { data: constraints, error: constraintsError },
    { data: skillRows, error: skillError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("current_country, current_role_title, onboarding_complete")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("career_goals")
      .select("id, mode, target_role, timeline_days")
      .eq("user_id", userId)
      .eq("active", true)
      .maybeSingle(),
    supabase
      .from("mobility_goals")
      .select("origin_country, destination_country")
      .eq("user_id", userId)
      .eq("active", true)
      .maybeSingle(),
    supabase
      .from("user_constraints")
      .select("budget_range, weekly_learning_hours")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("user_skills")
      .select("skill_name")
      .eq("user_id", userId)
      .order("created_at"),
  ]);

  if (
    profileError ||
    goalError ||
    mobilityError ||
    constraintsError ||
    skillError
  ) {
    return reply("Your planning profile could not be loaded safely.", 500);
  }
  if (
    !profile?.onboarding_complete ||
    !profile.current_country ||
    !profile.current_role_title ||
    !goal ||
    !constraints
  ) {
    return reply(
      "Complete your Skill Passport before generating a roadmap.",
      409,
    );
  }

  const destinationCountry = mobilityGoal?.destination_country ?? null;
  const jurisdiction = destinationCountry ?? profile.current_country;
  const { data: country, error: countryError } = await supabase
    .from("countries")
    .select("launch_status")
    .eq("code", jurisdiction)
    .maybeSingle();
  if (countryError || !country) {
    return reply("The selected country is not available for planning.", 409);
  }

  let generated;
  try {
    generated = generateSmartRoadmap({
      goalMode: goal.mode,
      currentRole: profile.current_role_title,
      targetRole: goal.target_role,
      skills: (skillRows ?? []).map((skill) => skill.skill_name),
      budgetRange: constraints.budget_range,
      weeklyLearningHours: constraints.weekly_learning_hours,
      timelineDays: goal.timeline_days,
      originCountry: mobilityGoal?.origin_country ?? profile.current_country,
      destinationCountry,
      countryPackPublished: country.launch_status === "published",
    });
  } catch {
    return reply("The roadmap inputs are incomplete or outside policy.", 400);
  }

  const steps = generated.steps.map((step, sequence) => {
    const window = generated.timeline.stepWindows[step.id];
    if (!window) throw new Error("Roadmap scheduling failed.");
    return {
      step_key: step.id,
      sequence,
      phase: step.phase,
      title: step.title,
      description: step.description,
      outcome: step.outcome,
      checklist: step.checklist,
      minimum_days: step.minimumDays,
      maximum_days: step.maximumDays,
      earliest_start_day: window.earliestStartDay,
      earliest_end_day: window.earliestEndDay,
      latest_start_day: window.latestStartDay,
      latest_end_day: window.latestEndDay,
      dependencies: step.dependencies,
      external_wait: step.externalWait,
      evidence_status: step.evidenceStatus,
    };
  });

  const { data: roadmapId, error: createError } = await supabase.rpc(
    "create_roadmap_version",
    {
      p_goal_id: goal.id,
      p_title: generated.title,
      p_subtitle: generated.subtitle,
      p_jurisdiction_code: generated.jurisdiction,
      p_target_days: generated.targetDays,
      p_earliest_completion_days: generated.timeline.earliestCompletionDays,
      p_latest_completion_days: generated.timeline.latestCompletionDays,
      p_feasible: generated.timeline.feasible,
      p_evidence_status: generated.evidenceStatus,
      p_warnings: generated.timeline.warnings,
      p_generator_version: generated.generatorVersion,
      p_steps: steps,
    },
  );
  if (createError || typeof roadmapId !== "string") {
    return reply("The roadmap could not be saved atomically.", 500);
  }

  try {
    const roadmap = await loadRoadmap(supabase, roadmapId);
    if (!roadmap) throw new Error("Roadmap unavailable after creation.");
    return NextResponse.json(
      { roadmap },
      { status: 201, headers: privateNoStoreHeaders() },
    );
  } catch {
    return reply("The roadmap was saved but could not be reloaded.", 500);
  }
}
