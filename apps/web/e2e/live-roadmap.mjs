import { readFile } from "node:fs/promises";

import { createClient } from "@supabase/supabase-js";

import { parseEnvironmentFile } from "../../../scripts/verify-live-integrations.mjs";

const clientOptions = {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
};

function requireValue(environment, name) {
  const value = environment[name]?.trim();
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

function assertNoError(error, step) {
  if (error) throw new Error(`${step} failed: ${error.message}`);
}

function roadmapStep(title = "Choose the exact outcome") {
  return {
    step_key: "direction",
    sequence: 0,
    phase: "direction",
    title,
    description: "Define the target and constraints before taking action.",
    outcome: "A clear and reviewable decision brief.",
    checklist: ["Write the target", "Record the constraints"],
    minimum_days: 2,
    maximum_days: 3,
    earliest_start_day: 0,
    earliest_end_day: 2,
    latest_start_day: 0,
    latest_end_day: 3,
    dependencies: [],
    external_wait: false,
    evidence_status: "profile_based",
  };
}

async function main() {
  const environment = parseEnvironmentFile(
    await readFile(new URL("../.env.local", import.meta.url), "utf8"),
  );
  const supabaseUrl = requireValue(environment, "NEXT_PUBLIC_SUPABASE_URL");
  const publishableKey = requireValue(
    environment,
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  );
  const secretKey = requireValue(environment, "SUPABASE_SECRET_KEY");
  const admin = createClient(supabaseUrl, secretKey, clientOptions);
  const runId = crypto.randomUUID();
  const password = `${crypto.randomUUID()}aA9!`;
  const users = [];

  try {
    for (const label of ["owner", "other"]) {
      const email = `goabrooj-roadmap-${label}-${runId}@example.invalid`;
      const created = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        password,
        user_metadata: { display_name: `Roadmap ${label} test` },
      });
      assertNoError(created.error, `create ${label} user`);
      if (!created.data.user) throw new Error(`${label} user was not created.`);
      const client = createClient(supabaseUrl, publishableKey, clientOptions);
      const signedIn = await client.auth.signInWithPassword({
        email,
        password,
      });
      assertNoError(signedIn.error, `${label} sign-in`);
      users.push({ client, id: created.data.user.id });
    }

    const [owner, other] = users;
    const onboarding = await owner.client.rpc("complete_onboarding", {
      p_display_name: "Roadmap Owner",
      p_goal_mode: "work-abroad",
      p_citizenship: "IN",
      p_current_country: "IN",
      p_city: null,
      p_education_level: "bachelors",
      p_experience_years: 3,
      p_current_role: "Data analyst",
      p_skills: ["SQL", "Excel"],
      p_destination_country: "AE",
      p_budget_range: "minimal",
      p_timeline_days: 90,
      p_weekly_learning_hours: 6,
      p_service_consent: true,
      p_ai_consent: false,
    });
    assertNoError(onboarding.error, "complete roadmap onboarding");

    const goal = await owner.client
      .from("career_goals")
      .select("id")
      .eq("active", true)
      .single();
    assertNoError(goal.error, "load active roadmap goal");

    const createdRoadmap = await owner.client.rpc("create_roadmap_version", {
      p_goal_id: goal.data.id,
      p_title: "Live secure roadmap",
      p_subtitle: "A disposable dependency-aware integration test.",
      p_jurisdiction_code: "AE",
      p_target_days: 90,
      p_earliest_completion_days: 2,
      p_latest_completion_days: 3,
      p_feasible: true,
      p_evidence_status: "framework",
      p_warnings: ["Official verification required."],
      p_generator_version: "live-test-v1",
      p_steps: [roadmapStep()],
    });
    assertNoError(createdRoadmap.error, "create roadmap version");

    const roadmap = await owner.client
      .from("roadmap_versions")
      .select("id, version_number, status")
      .eq("id", createdRoadmap.data)
      .single();
    assertNoError(roadmap.error, "owner roadmap read");
    if (roadmap.data.version_number !== 1 || roadmap.data.status !== "active") {
      throw new Error("Initial roadmap version state is incorrect.");
    }

    const step = await owner.client
      .from("roadmap_steps")
      .select("id, step_key")
      .eq("roadmap_id", roadmap.data.id)
      .single();
    assertNoError(step.error, "owner roadmap step read");
    const progress = await owner.client
      .from("roadmap_step_progress")
      .update({
        status: "completed",
        note: "Live RLS check complete.",
        completed_at: new Date().toISOString(),
      })
      .eq("roadmap_id", roadmap.data.id)
      .eq("step_id", step.data.id)
      .select("status, completed_at")
      .single();
    assertNoError(progress.error, "owner progress update");
    if (progress.data.status !== "completed" || !progress.data.completed_at) {
      throw new Error("Completed progress was not persisted correctly.");
    }

    for (const table of [
      "roadmap_versions",
      "roadmap_steps",
      "roadmap_step_progress",
    ]) {
      const crossUser = await other.client.from(table).select("*");
      assertNoError(crossUser.error, `${table} cross-user query`);
      if (crossUser.data.length !== 0) {
        throw new Error(`${table} exposed owner data to another user.`);
      }
    }

    const forbiddenUpdate = await other.client
      .from("roadmap_step_progress")
      .update({ status: "blocked", completed_at: null })
      .eq("roadmap_id", roadmap.data.id)
      .eq("step_id", step.data.id)
      .select("status");
    assertNoError(forbiddenUpdate.error, "cross-user progress update query");
    if (forbiddenUpdate.data.length !== 0) {
      throw new Error("Another user changed private roadmap progress.");
    }

    const regenerated = await owner.client.rpc("create_roadmap_version", {
      p_goal_id: goal.data.id,
      p_title: "Updated live secure roadmap",
      p_subtitle: "A regenerated disposable integration test.",
      p_jurisdiction_code: "AE",
      p_target_days: 90,
      p_earliest_completion_days: 2,
      p_latest_completion_days: 3,
      p_feasible: true,
      p_evidence_status: "framework",
      p_warnings: [],
      p_generator_version: "live-test-v2",
      p_steps: [roadmapStep("Refresh the exact outcome")],
    });
    assertNoError(regenerated.error, "regenerate roadmap version");
    const versions = await owner.client
      .from("roadmap_versions")
      .select("id, version_number, status")
      .order("version_number");
    assertNoError(versions.error, "load roadmap version history");
    if (
      versions.data.length !== 2 ||
      versions.data[0]?.status !== "archived" ||
      versions.data[1]?.status !== "active" ||
      versions.data[1]?.version_number !== 2
    ) {
      throw new Error("Atomic roadmap version history is incorrect.");
    }
    const archivedUpdate = await owner.client
      .from("roadmap_step_progress")
      .update({ status: "blocked", completed_at: null })
      .eq("roadmap_id", versions.data[0].id)
      .select("status");
    assertNoError(archivedUpdate.error, "archived progress update query");
    if (archivedUpdate.data.length !== 0) {
      throw new Error("Archived roadmap progress remained mutable.");
    }

    console.log(
      "PASS roadmap-live: generation persistence, progress, versioning, and cross-user RLS verified",
    );
  } finally {
    for (const user of users) {
      await admin.auth.admin.deleteUser(user.id);
    }
  }
}

await main();
