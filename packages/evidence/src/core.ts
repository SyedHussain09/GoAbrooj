import { z } from "zod";

export const sourceTierSchema = z.enum(["A", "B", "C", "D", "E"]);
export const evidenceStatusSchema = z.enum([
  "verified",
  "partial",
  "insufficient",
  "conflicting",
]);

export const evidenceSourceSchema = z.object({
  sourceId: z.uuid(),
  sourceVersionId: z.uuid(),
  title: z.string().min(1),
  authority: z.string().min(1),
  officialUrl: z.url().startsWith("https://"),
  jurisdiction: z.string().min(2),
  tier: sourceTierSchema,
  publicationState: z.literal("published"),
  publishedAt: z.iso.datetime().nullable(),
  effectiveAt: z.iso.datetime().nullable(),
  lastCheckedAt: z.iso.datetime(),
  freshness: z.enum([
    "current",
    "review_due",
    "stale",
    "superseded",
    "conflicting",
  ]),
});

export const evidenceClaimSchema = z.object({
  claimId: z.uuid(),
  text: z.string().min(1),
  factId: z.uuid(),
  risk: z.enum(["low", "high"]),
  jurisdiction: z.string().min(2),
  sourceVersionIds: z.array(z.uuid()).min(1),
});

export const evidenceAnswerSchema = z.object({
  answer: z.string(),
  jurisdiction: z.string().min(2),
  asOf: z.iso.datetime(),
  evidenceStatus: evidenceStatusSchema,
  confidence: z.enum(["high", "medium", "low"]),
  claims: z.array(evidenceClaimSchema),
  sources: z.array(evidenceSourceSchema),
  assumptions: z.array(z.string()),
  caveats: z.array(z.string()),
  nextActions: z.array(z.string()),
  unverifiedQuestions: z.array(z.string()),
});

export type EvidenceAnswer = z.infer<typeof evidenceAnswerSchema>;
export type EvidenceSource = z.infer<typeof evidenceSourceSchema>;

export interface CitationValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateAnswerCitations(
  answer: EvidenceAnswer,
): CitationValidationResult {
  const errors: string[] = [];
  const sourceVersions = new Map(
    answer.sources.map((source) => [source.sourceVersionId, source]),
  );

  for (const claim of answer.claims) {
    if (claim.jurisdiction !== answer.jurisdiction) {
      errors.push(`Claim ${claim.claimId} mixes jurisdictions.`);
    }
    for (const sourceVersionId of claim.sourceVersionIds) {
      const source = sourceVersions.get(sourceVersionId);
      if (!source) {
        errors.push(
          `Claim ${claim.claimId} cites evidence that was not retrieved.`,
        );
        continue;
      }
      if (source.jurisdiction !== answer.jurisdiction) {
        errors.push(
          `Source ${source.sourceId} is from an incompatible jurisdiction.`,
        );
      }
      if (
        ["stale", "superseded"].includes(source.freshness) &&
        claim.risk === "high"
      ) {
        errors.push(
          `High-risk claim ${claim.claimId} relies on ${source.freshness} evidence.`,
        );
      }
      if (claim.risk === "high" && !["A", "B"].includes(source.tier)) {
        errors.push(
          `High-risk claim ${claim.claimId} lacks a Tier A or B source.`,
        );
      }
    }
  }

  if (answer.evidenceStatus === "verified" && answer.claims.length === 0) {
    errors.push("A verified answer must contain at least one supported claim.");
  }

  return { valid: errors.length === 0, errors };
}

export function createInsufficientEvidenceAnswer(
  jurisdiction: string,
  checkedSources: EvidenceSource[],
  unverifiedQuestions: string[],
): EvidenceAnswer {
  return {
    answer:
      "This could not be verified from the currently approved official evidence.",
    jurisdiction,
    asOf: new Date().toISOString(),
    evidenceStatus: "insufficient",
    confidence: "low",
    claims: [],
    sources: checkedSources,
    assumptions: [],
    caveats: [
      "Requirements may change. Verify on the linked official portal before acting.",
    ],
    nextActions: [
      "Review the listed official sources or ask a narrower jurisdiction-specific question.",
    ],
    unverifiedQuestions,
  };
}
