import { NextResponse } from "next/server";

import { readBoundedJsonRequest } from "@goabrooj/security";

import { onboardingSchema } from "@/features/onboarding/schema";
import { isSameOriginMutation } from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { message: "The profile request origin was rejected." },
      { status: 403 },
    );
  }
  const body = await readBoundedJsonRequest(request, 16_384);
  if (!body.success) {
    return NextResponse.json(
      { message: "A small JSON onboarding request is required." },
      { status: body.status },
    );
  }
  const parsed = onboardingSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Review the highlighted profile fields." },
      { status: 400 },
    );
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase)
    return NextResponse.json(
      { message: "Secure profile storage is not configured." },
      { status: 503 },
    );
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims?.sub) {
    return NextResponse.json(
      { message: "Your secure session has expired. Sign in again." },
      { status: 401 },
    );
  }
  const input = parsed.data;
  const { error } = await supabase.rpc("complete_onboarding", {
    p_display_name: input.displayName,
    p_goal_mode: input.goalMode,
    p_citizenship: input.citizenship,
    p_current_country: input.currentCountry,
    p_city: input.city || null,
    p_education_level: input.educationLevel,
    p_experience_years: input.experienceYears,
    p_current_role: input.currentRole,
    p_skills: input.skills,
    p_destination_country: input.destinationCountry,
    p_budget_range: input.budgetRange,
    p_timeline_days: input.timelineDays,
    p_weekly_learning_hours: input.weeklyLearningHours,
    p_service_consent: input.serviceConsent,
    p_ai_consent: input.aiConsent,
  });
  if (error) {
    return NextResponse.json(
      {
        message:
          "The profile could not be saved safely. No partial update was accepted.",
      },
      { status: 500 },
    );
  }
  return NextResponse.json({
    message: "Your Skill Passport is saved with a consent record.",
  });
}
