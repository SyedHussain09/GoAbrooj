import { NextResponse } from "next/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

interface InsufficientRecommendationResponse {
  status: "insufficient_evidence" | "profile_required";
  jurisdiction: string | null;
  asOf: string;
  evidenceStatus: "insufficient";
  message: string;
  blockingReasons: string[];
  nextActions: string[];
}

function insufficient(
  body: Omit<InsufficientRecommendationResponse, "asOf" | "evidenceStatus">,
  status = 409,
) {
  return NextResponse.json(
    {
      ...body,
      asOf: new Date().toISOString(),
      evidenceStatus: "insufficient" as const,
    },
    { status, headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return insufficient(
      {
        status: "insufficient_evidence",
        jurisdiction: null,
        message: "Secure recommendation storage is not configured.",
        blockingReasons: ["The private data service is unavailable."],
        nextActions: ["Try again after the service is configured."],
      },
      503,
    );
  }

  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") {
    return insufficient(
      {
        status: "profile_required",
        jurisdiction: null,
        message: "Your secure session has expired.",
        blockingReasons: ["An authenticated user session is required."],
        nextActions: ["Sign in and run the check again."],
      },
      401,
    );
  }

  const [{ data: profile, error: profileError }, { data: mobilityGoal }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("current_country, onboarding_complete")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("mobility_goals")
        .select("destination_country")
        .eq("user_id", userId)
        .eq("active", true)
        .maybeSingle(),
    ]);

  if (profileError || !profile?.onboarding_complete) {
    return insufficient({
      status: "profile_required",
      jurisdiction: null,
      message: "Complete your Skill Passport before checking possible paths.",
      blockingReasons: ["A complete profile and consent record are required."],
      nextActions: ["Complete the four onboarding steps."],
    });
  }

  const jurisdiction =
    mobilityGoal?.destination_country ?? profile.current_country;
  if (!jurisdiction) {
    return insufficient({
      status: "profile_required",
      jurisdiction: null,
      message: "Choose a current or destination country first.",
      blockingReasons: ["No exact jurisdiction was selected."],
      nextActions: ["Update your Skill Passport with the country to evaluate."],
    });
  }

  const { data: country, error: countryError } = await supabase
    .from("countries")
    .select("name, launch_status, publication_gate_score")
    .eq("code", jurisdiction)
    .maybeSingle();

  if (countryError || !country || country.launch_status !== "published") {
    return insufficient({
      status: "insufficient_evidence",
      jurisdiction,
      message: `GoAbrooj cannot yet publish personalized paths for ${country?.name ?? jurisdiction}.`,
      blockingReasons: [
        "The country pack has not passed legal, source-coverage, freshness, and evaluation review.",
        "No recommendation score will be generated from validation-stage or link-only sources.",
      ],
      nextActions: [
        "Use the official-source links for primary research.",
        "Return after the country pack receives named human approval.",
      ],
    });
  }

  return insufficient({
    status: "insufficient_evidence",
    jurisdiction,
    message:
      "This country pack is published, but no evaluated market model is available.",
    blockingReasons: [
      "A provenance-complete occupation dataset and promoted evaluation artifact are required.",
    ],
    nextActions: [
      "Continue with official-source research while model evaluation is completed.",
    ],
  });
}
