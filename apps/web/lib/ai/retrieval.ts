import "server-only";

import { z } from "zod";

import { AiUnavailableError } from "@goabrooj/ai";
import { retrievedFactSchema, type RetrievedFact } from "@goabrooj/evidence";

import type { AiRuntimeConfiguration } from "./server";

const rawSourceSchema = z.object({
  sourceId: z.uuid(),
  sourceVersionId: z.uuid(),
  title: z.string().min(1),
  authority: z.string().min(1),
  officialUrl: z.url().startsWith("https://"),
  jurisdiction: z.string().min(2),
  tier: z.enum(["A", "B", "C", "D", "E"]),
  publishedAt: z.string().nullable(),
  effectiveAt: z.string().nullable(),
  lastCheckedAt: z.string().min(1),
  freshness: z.enum([
    "current",
    "review_due",
    "stale",
    "superseded",
    "conflicting",
  ]),
  minimalExcerpt: z.string().nullable().optional(),
});

const rawMatchSchema = z.object({
  fact_id: z.uuid(),
  jurisdiction_code: z.string().min(2),
  claim: z.string().min(1),
  risk_level: z.enum(["low", "high"]),
  semantic_score: z.number().finite(),
  lexical_score: z.number().finite(),
  hybrid_score: z.number().finite(),
  sources: z.array(rawSourceSchema).min(1),
});

function dateToIso(value: string | null): string | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T00:00:00.000Z`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AiUnavailableError(
      "Retrieved evidence contained an invalid date.",
    );
  }
  return date.toISOString();
}

function halfVectorLiteral(vector: readonly number[]): string {
  if (
    vector.length !== 2_048 ||
    vector.some((value) => !Number.isFinite(value))
  ) {
    throw new AiUnavailableError("Query embedding dimensions are invalid.");
  }
  return `[${vector.join(",")}]`;
}

export async function retrievePublishedFacts(
  configuration: AiRuntimeConfiguration,
  input: { jurisdiction: string; question: string; requestId: string },
  signal: AbortSignal,
): Promise<RetrievedFact[]> {
  if (!configuration.embeddingProvider) {
    throw new AiUnavailableError("RAG embeddings are disabled.");
  }
  const embedded = await configuration.embeddingProvider.embed(
    {
      input: [input.question],
      inputType: "query",
      requestId: input.requestId,
    },
    signal,
  );
  const vector = embedded.vectors[0];
  if (!vector) throw new AiUnavailableError("Query embedding is unavailable.");

  const { data, error } = await configuration.admin.rpc(
    "match_published_facts",
    {
      p_jurisdiction_code: input.jurisdiction,
      p_query_text: input.question,
      p_query_embedding: halfVectorLiteral(vector),
      p_embedding_model: embedded.model,
      p_match_count: configuration.ragTopK,
    },
  );
  if (error || !Array.isArray(data)) {
    throw new AiUnavailableError("Verified evidence retrieval is unavailable.");
  }
  return data.map((row) => {
    const parsed = rawMatchSchema.parse(row);
    return retrievedFactSchema.parse({
      factId: parsed.fact_id,
      jurisdiction: parsed.jurisdiction_code,
      claim: parsed.claim,
      risk: parsed.risk_level,
      hybridScore: parsed.hybrid_score,
      sources: parsed.sources.map((source) => ({
        sourceId: source.sourceId,
        sourceVersionId: source.sourceVersionId,
        title: source.title,
        authority: source.authority,
        officialUrl: source.officialUrl,
        jurisdiction: source.jurisdiction,
        tier: source.tier,
        publicationState: "published" as const,
        publishedAt: dateToIso(source.publishedAt),
        effectiveAt: dateToIso(source.effectiveAt),
        lastCheckedAt: dateToIso(source.lastCheckedAt)!,
        freshness: source.freshness,
      })),
    });
  });
}
