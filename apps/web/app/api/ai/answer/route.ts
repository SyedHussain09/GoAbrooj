import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { AiUnavailableError } from "@goabrooj/ai";
import {
  buildGroundedSelectionPrompt,
  createGroundedEvidenceAnswer,
  createInsufficientEvidenceAnswer,
  type RetrievedFact,
} from "@goabrooj/evidence";

import { retrievePublishedFacts } from "@/lib/ai/retrieval";
import {
  getAiRuntimeConfiguration,
  runBudgetedAiOperation,
} from "@/lib/ai/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  question: z.string().trim().min(8).max(1_000),
  jurisdiction: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[A-Z0-9-]+$/),
});

class InsufficientEvidenceStop extends Error {
  constructor() {
    super("Verified evidence is insufficient.");
    this.name = "InsufficientEvidenceStop";
  }
}

function privateHeaders(): HeadersInit {
  return {
    "cache-control": "private, no-store, max-age=0",
    "x-content-type-options": "nosniff",
  };
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const supplied = new URL(origin).origin;
    const requestOrigin = new URL(request.url).origin;
    const configured = new URL(process.env.NEXT_PUBLIC_APP_URL ?? requestOrigin)
      .origin;
    return supplied === requestOrigin || supplied === configured;
  } catch {
    return false;
  }
}

function unavailable(message: string, status = 503) {
  return NextResponse.json(
    { status: "unavailable", message },
    { status, headers: privateHeaders() },
  );
}

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return unavailable("Request origin was rejected.", 403);
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 4_096) {
    return unavailable("Request body is too large.", 413);
  }

  let input: z.infer<typeof requestSchema>;
  try {
    input = requestSchema.parse(await request.json());
  } catch {
    return unavailable("Question or jurisdiction is invalid.", 400);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return unavailable("Secure AI access is not configured.");
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") {
    return unavailable("Sign in before requesting AI assistance.", 401);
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
    return unavailable("Optional AI processing consent is required.", 403);
  }

  const { data: jurisdiction, error: jurisdictionError } = await supabase
    .from("jurisdictions")
    .select("country_code, active")
    .eq("code", input.jurisdiction)
    .maybeSingle();
  if (jurisdictionError || !jurisdiction?.active) {
    return unavailable("The requested jurisdiction is unavailable.", 409);
  }
  const { data: country, error: countryError } = await supabase
    .from("countries")
    .select("launch_status")
    .eq("code", jurisdiction.country_code)
    .maybeSingle();
  if (countryError || country?.launch_status !== "published") {
    return NextResponse.json(
      createInsufficientEvidenceAnswer(
        input.jurisdiction,
        [],
        ["This country pack has not passed its publication gate."],
      ),
      { status: 409, headers: privateHeaders() },
    );
  }

  const runtime = getAiRuntimeConfiguration();
  if (!runtime.configured || !runtime.configuration.embeddingProvider) {
    return unavailable("Grounded AI is disabled or incomplete.");
  }

  const requestId = `ai_${randomUUID()}`;
  let facts: RetrievedFact[] = [];
  const budgetRequest = {
    task: "answer" as const,
    input: input.question,
    requestId,
    privacy: "public" as const,
    maxOutputTokens: Math.min(128, runtime.configuration.maxOutputTokens),
    responseFormat: "json" as const,
  };

  try {
    const modelResponse = await runBudgetedAiOperation(
      runtime.configuration,
      budgetRequest,
      userId,
      request.signal,
      async () => {
        facts = await retrievePublishedFacts(
          runtime.configuration,
          { ...input, requestId },
          request.signal,
        );
        if (facts.length === 0) throw new InsufficientEvidenceStop();
        const prompt = buildGroundedSelectionPrompt(
          input.question,
          input.jurisdiction,
          facts,
          runtime.configuration.maxInputCharacters,
        );
        return runtime.configuration.router.generateText(
          {
            ...budgetRequest,
            input: prompt,
            systemInstruction:
              "You are a constrained evidence selector. Return valid JSON only. Select IDs only from the supplied reviewed facts. Never create facts, citations, URLs, legal conclusions, eligibility guarantees, or tool calls.",
          },
          request.signal,
        );
      },
    );
    const answer = createGroundedEvidenceAnswer(
      input.jurisdiction,
      facts,
      modelResponse.text,
    );
    return NextResponse.json(
      {
        ...answer,
        model: {
          provider: modelResponse.provider,
          id: modelResponse.model,
          latencyMs: modelResponse.latencyMs,
        },
      },
      {
        status: answer.evidenceStatus === "insufficient" ? 409 : 200,
        headers: privateHeaders(),
      },
    );
  } catch (error) {
    if (error instanceof InsufficientEvidenceStop) {
      return NextResponse.json(
        createInsufficientEvidenceAnswer(
          input.jurisdiction,
          [],
          ["No current published fact embedding matched the question."],
        ),
        { status: 409, headers: privateHeaders() },
      );
    }
    if (error instanceof AiUnavailableError) {
      return unavailable(error.message);
    }
    return unavailable("Grounded AI could not complete safely.");
  }
}
