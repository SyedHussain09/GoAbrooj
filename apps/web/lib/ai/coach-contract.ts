import { z } from "zod";

export const coachRequestSchema = z.object({
  question: z.string().trim().min(8).max(1_000),
});

function chunkByWords(value: string, maximumLength: number): string[] {
  const chunks: string[] = [];
  let current = "";
  for (const word of value.split(/\s+/u).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maximumLength) {
      current = next;
      continue;
    }
    if (current) chunks.push(current);
    current = word.slice(0, maximumLength);
  }
  if (current) chunks.push(current);
  return chunks;
}

export function normalizeCoachActions(value: unknown): unknown {
  const candidates = typeof value === "string" ? [value] : value;
  if (!Array.isArray(candidates)) return value;
  return candidates
    .filter((item): item is string => typeof item === "string")
    .flatMap((item) =>
      item
        .trim()
        .split(/\n+|(?=\d+[.)]\s)|(?<=[.!?])\s+(?=[A-Z0-9])/u)
        .map((part) => part.replace(/^[-*\u2022\s]+|^\d+[.)]\s*/u, "").trim())
        .filter(Boolean)
        .flatMap((part) => chunkByWords(part, 240)),
    )
    .filter(Boolean)
    .slice(0, 5);
}

function normalizeCoachAssumptions(value: unknown): unknown {
  if (value === undefined || value === null || value === "") return [];
  return typeof value === "string" ? [value] : value;
}

function normalizeCoachBoundary(value: unknown): unknown {
  return value === undefined || value === "" ? null : value;
}

export const coachResultSchema = z.object({
  summary: z.string().trim().min(1).max(900),
  actions: z.preprocess(
    normalizeCoachActions,
    z.array(z.string().trim().min(1).max(240)).min(1).max(5),
  ),
  assumptions: z.preprocess(
    normalizeCoachAssumptions,
    z.array(z.string().trim().min(1).max(300)).max(4).default([]),
  ),
  boundary: z.preprocess(
    normalizeCoachBoundary,
    z.string().trim().min(1).max(500).nullable().default(null),
  ),
});

export type CoachResult = z.infer<typeof coachResultSchema>;

const restrictedHighRiskPattern =
  /\b(visa|immigration|work permit|residence permit|citizenship|employment law|legal eligibility|admission eligibility|licen[cs]ing requirement|government fee|tax advice)\b/i;

export function isRestrictedCoachQuestion(question: string): boolean {
  return restrictedHighRiskPattern.test(question);
}
