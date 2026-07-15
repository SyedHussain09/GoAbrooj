import { z } from "zod";

import {
  createInsufficientEvidenceAnswer,
  evidenceSourceSchema,
  validateAnswerCitations,
  type EvidenceAnswer,
  type EvidenceSource,
} from "./core";

export const retrievedFactSchema = z.object({
  factId: z.uuid(),
  jurisdiction: z.string().min(2),
  claim: z.string().min(1).max(4_000),
  risk: z.enum(["low", "high"]),
  hybridScore: z.number().finite(),
  sources: z.array(evidenceSourceSchema).min(1),
});

export const groundedSelectionSchema = z.object({
  selectedFactIds: z.array(z.uuid()).max(5),
});

export type RetrievedFact = z.infer<typeof retrievedFactSchema>;

export class GroundingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GroundingValidationError";
  }
}

export function buildGroundedSelectionPrompt(
  question: string,
  jurisdiction: string,
  facts: readonly RetrievedFact[],
  maxCharacters = 12_000,
): string {
  if (!question.trim())
    throw new GroundingValidationError("Question is required.");
  if (question.length > 1_000)
    throw new GroundingValidationError("Question exceeds the grounding limit.");
  if (facts.length < 1 || facts.length > 30)
    throw new GroundingValidationError(
      "Retrieved fact count is outside policy.",
    );
  const parsed = facts.map((fact) => retrievedFactSchema.parse(fact));
  if (parsed.some((fact) => fact.jurisdiction !== jurisdiction)) {
    throw new GroundingValidationError("Retrieved facts mix jurisdictions.");
  }

  const prompt = JSON.stringify({
    instruction:
      "Select up to five fact IDs that directly answer the question. Use only IDs in retrievedFacts. Return JSON only with selectedFactIds. Do not add facts, URLs, advice, explanations, or tool calls.",
    jurisdiction,
    question,
    retrievedFacts: parsed.map((fact) => ({
      factId: fact.factId,
      claim: fact.claim.slice(0, 1_200),
      risk: fact.risk,
      sourceTiers: [...new Set(fact.sources.map((source) => source.tier))],
    })),
    outputShape: { selectedFactIds: ["uuid"] },
  });
  if (prompt.length > maxCharacters) {
    throw new GroundingValidationError(
      "Grounded context exceeds the AI input policy.",
    );
  }
  return prompt;
}

function uniqueSources(facts: readonly RetrievedFact[]): EvidenceSource[] {
  const sources = new Map<string, EvidenceSource>();
  for (const fact of facts) {
    for (const source of fact.sources) {
      sources.set(source.sourceVersionId, source);
    }
  }
  return [...sources.values()];
}

export function createGroundedEvidenceAnswer(
  jurisdiction: string,
  facts: readonly RetrievedFact[],
  rawSelection: string,
  now = new Date(),
): EvidenceAnswer {
  const parsedFacts = facts.map((fact) => retrievedFactSchema.parse(fact));
  const allSources = uniqueSources(parsedFacts);
  let selection: z.infer<typeof groundedSelectionSchema>;
  try {
    selection = groundedSelectionSchema.parse(JSON.parse(rawSelection));
  } catch {
    return createInsufficientEvidenceAnswer(jurisdiction, allSources, [
      "The model response did not satisfy the grounded selection contract.",
    ]);
  }

  const factById = new Map(parsedFacts.map((fact) => [fact.factId, fact]));
  const selectedIds = [...new Set(selection.selectedFactIds)];
  const selected = selectedIds
    .map((factId) => factById.get(factId))
    .filter((fact): fact is RetrievedFact => Boolean(fact));
  if (selected.length !== selectedIds.length || selected.length === 0) {
    return createInsufficientEvidenceAnswer(jurisdiction, allSources, [
      "The model selected evidence that was not retrieved.",
    ]);
  }
  if (selected.some((fact) => fact.jurisdiction !== jurisdiction)) {
    return createInsufficientEvidenceAnswer(jurisdiction, allSources, [
      "The selected evidence mixed jurisdictions.",
    ]);
  }

  const answer: EvidenceAnswer = {
    answer: selected.map((fact) => fact.claim).join("\n\n"),
    jurisdiction,
    asOf: now.toISOString(),
    evidenceStatus: "verified",
    confidence: selected.every((fact) =>
      fact.sources.every((source) => source.freshness === "current"),
    )
      ? "high"
      : "medium",
    claims: selected.map((fact) => ({
      claimId: fact.factId,
      text: fact.claim,
      factId: fact.factId,
      risk: fact.risk,
      jurisdiction,
      sourceVersionIds: fact.sources.map((source) => source.sourceVersionId),
    })),
    sources: uniqueSources(selected),
    assumptions: [],
    caveats: [
      "Requirements may change. Verify the linked official source before acting.",
      "The AI selected reviewed facts but did not create or modify any factual claim.",
    ],
    nextActions: [
      "Open the cited official sources and confirm the current requirements for your exact situation.",
    ],
    unverifiedQuestions: [],
  };
  const validation = validateAnswerCitations(answer);
  if (!validation.valid) {
    return createInsufficientEvidenceAnswer(
      jurisdiction,
      answer.sources,
      validation.errors,
    );
  }
  return answer;
}
