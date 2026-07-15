import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { AiUnavailableError } from "@goabrooj/ai";

import {
  coachRequestSchema,
  coachResultSchema,
  isRestrictedCoachQuestion,
} from "@/lib/ai/coach-contract";
import { getAiRuntimeConfiguration, runBudgetedAiText } from "@/lib/ai/server";
import { isSameOriginMutation } from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function privateHeaders(): HeadersInit {
  return {
    "cache-control": "private, no-store, max-age=0",
    "x-content-type-options": "nosniff",
  };
}

function unavailable(message: string, status = 503) {
  return NextResponse.json(
    { status: "unavailable", message },
    { status, headers: privateHeaders() },
  );
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request))
    return unavailable("Request origin was rejected.", 403);
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 4_096) {
    return unavailable("Request body is too large.", 413);
  }

  let input;
  try {
    input = coachRequestSchema.parse(await request.json());
  } catch {
    return unavailable(
      "Enter a career question between 8 and 1,000 characters.",
      400,
    );
  }

  if (isRestrictedCoachQuestion(input.question)) {
    return NextResponse.json(
      {
        status: "boundary",
        message:
          "This question needs country-specific reviewed official evidence. Use the official-source guidance route instead of general career coaching.",
      },
      { status: 409, headers: privateHeaders() },
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase)
    return unavailable("Secure career guidance is not configured.");
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") {
    return unavailable("Sign in before requesting career guidance.", 401);
  }

  const { data: consent, error: consentError } = await supabase
    .from("user_consents")
    .select("granted")
    .eq("user_id", userId)
    .eq("purpose", "ai_processing")
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (consentError || !consent?.granted) {
    return unavailable("Optional model processing consent is required.", 403);
  }

  const runtime = getAiRuntimeConfiguration();
  if (!runtime.configured)
    return unavailable("Career guidance is currently disabled.");

  const requestId = `coach_${randomUUID()}`;
  try {
    const modelResponse = await runBudgetedAiText(
      runtime.configuration,
      {
        task: "answer",
        input: JSON.stringify({
          question: input.question,
          outputShape: {
            summary: "string",
            actions: ["2 to 5 concise actions"],
            assumptions: ["0 to 4 explicit assumptions"],
            boundary: "string or null",
          },
        }),
        requestId,
        privacy: "profile",
        maxOutputTokens: Math.min(512, runtime.configuration.maxOutputTokens),
        responseFormat: "json",
        systemInstruction:
          "You are the GoAbrooj Career Desk. Provide low-risk career reflection, skill planning, portfolio, resume, interview, and execution guidance only. Use only the user's supplied question. Do not claim live labor-market data. Do not provide or infer visa, immigration, work-permit, employment-law, licensing, accreditation, government-fee, tax, admission-eligibility, medical, legal, or financial facts. Never promise an outcome. Return valid JSON only matching the supplied outputShape. Keep actions practical and concise. State assumptions. Use boundary when the request needs evidence or a qualified authority.",
      },
      userId,
      request.signal,
    );
    let decoded: unknown;
    try {
      decoded = JSON.parse(modelResponse.text);
    } catch {
      console.warn("Career Desk response rejected", {
        requestId,
        category: "invalid_json",
        finishReason: modelResponse.finishReason,
      });
      return unavailable("Career guidance returned an incomplete response.");
    }
    const parsedResult = coachResultSchema.safeParse(decoded);
    if (!parsedResult.success) {
      console.warn("Career Desk response rejected", {
        requestId,
        category: "invalid_shape",
        issues: parsedResult.error.issues.map((issue) => ({
          code: issue.code,
          path: issue.path.join("."),
        })),
        finishReason: modelResponse.finishReason,
      });
      return unavailable("Career guidance returned an unusable response.");
    }
    const result = parsedResult.data;
    return NextResponse.json(
      {
        status: "complete",
        result,
        limitations:
          "General career coaching only. It does not use live labor-market or country-rule data.",
        model: {
          provider: modelResponse.provider,
          id: modelResponse.model,
          latencyMs: modelResponse.latencyMs,
        },
      },
      { headers: privateHeaders() },
    );
  } catch (error) {
    if (error instanceof AiUnavailableError) return unavailable(error.message);
    return unavailable("Career guidance could not complete safely.");
  }
}
