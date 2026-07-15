import { createHash } from "node:crypto";

export const RETRIEVAL_MODEL_VERSION = "tfidf-occupation-skill-v1";

export interface VerifiedOccupationRecord {
  stableId: string;
  title: string;
  description: string;
  skills: string[];
  sourceVersionIds: string[];
}

export interface SparseVector {
  norm: number;
  values: Record<string, number>;
}

export interface RetrievalModel {
  kind: typeof RETRIEVAL_MODEL_VERSION;
  trainedAt: string;
  datasetHash: string;
  sourceVersionIds: string[];
  documentCount: number;
  vocabularySize: number;
  inverseDocumentFrequency: Record<string, number>;
  occupations: Array<{
    stableId: string;
    title: string;
    vector: SparseVector;
  }>;
}

export interface RetrievalResult {
  stableId: string;
  title: string;
  score: number;
  matchedTerms: Array<{ term: string; contribution: number }>;
}

export interface RetrievalEvaluation {
  evaluatedQueries: number;
  top1Accuracy: number;
  recallAt5: number;
  sourceCoverage: number;
}

const STOP_WORDS = new Set([
  "and",
  "for",
  "from",
  "into",
  "the",
  "this",
  "that",
  "with",
  "your",
]);

export function tokenize(value: string): string[] {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}+#.]+/gu, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function stableDatasetHash(records: VerifiedOccupationRecord[]): string {
  const canonical = [...records]
    .sort((left, right) => left.stableId.localeCompare(right.stableId))
    .map((record) => ({
      stableId: record.stableId,
      title: record.title.trim(),
      description: record.description.trim(),
      skills: [...new Set(record.skills.map((skill) => skill.trim()))].sort(),
      sourceVersionIds: [...new Set(record.sourceVersionIds)].sort(),
    }));
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

function termFrequency(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  const total = Math.max(tokens.length, 1);
  for (const [token, count] of counts) counts.set(token, count / total);
  return counts;
}

function vectorize(
  tokens: string[],
  inverseDocumentFrequency: Record<string, number>,
): SparseVector {
  const values: Record<string, number> = {};
  for (const [term, frequency] of termFrequency(tokens)) {
    const inverseFrequency = inverseDocumentFrequency[term];
    if (inverseFrequency !== undefined)
      values[term] = frequency * inverseFrequency;
  }
  const norm = Math.sqrt(
    Object.values(values).reduce((sum, value) => sum + value * value, 0),
  );
  return { norm, values };
}

export function trainVerifiedTfidfModel(
  records: VerifiedOccupationRecord[],
  options: { minimumRecords?: number; trainedAt?: string } = {},
): RetrievalModel {
  const minimumRecords = options.minimumRecords ?? 100;
  if (records.length < minimumRecords) {
    throw new Error(
      `At least ${minimumRecords} verified occupation records are required.`,
    );
  }
  if (records.some((record) => record.sourceVersionIds.length === 0)) {
    throw new Error(
      "Every training record must reference at least one approved source version.",
    );
  }
  if (
    new Set(records.map((record) => record.stableId)).size !== records.length
  ) {
    throw new Error("Training records must have unique stable identifiers.");
  }

  const documents = records.map((record) =>
    tokenize(
      `${record.title} ${record.description} ${record.skills.join(" ")}`,
    ),
  );
  const documentFrequency = new Map<string, number>();
  for (const terms of documents) {
    for (const term of new Set(terms)) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  const inverseDocumentFrequency: Record<string, number> = {};
  for (const [term, count] of documentFrequency) {
    inverseDocumentFrequency[term] =
      Math.log((records.length + 1) / (count + 1)) + 1;
  }

  return {
    kind: RETRIEVAL_MODEL_VERSION,
    trainedAt: options.trainedAt ?? new Date().toISOString(),
    datasetHash: stableDatasetHash(records),
    sourceVersionIds: [
      ...new Set(records.flatMap((record) => record.sourceVersionIds)),
    ].sort(),
    documentCount: records.length,
    vocabularySize: Object.keys(inverseDocumentFrequency).length,
    inverseDocumentFrequency,
    occupations: records.map((record, index) => ({
      stableId: record.stableId,
      title: record.title,
      vector: vectorize(documents[index] ?? [], inverseDocumentFrequency),
    })),
  };
}

export function retrieveOccupations(
  model: RetrievalModel,
  query: string | string[],
  limit = 10,
): RetrievalResult[] {
  const queryVector = vectorize(
    tokenize(Array.isArray(query) ? query.join(" ") : query),
    model.inverseDocumentFrequency,
  );
  if (queryVector.norm === 0) return [];

  return model.occupations
    .map((occupation) => {
      const matchedTerms = Object.entries(queryVector.values)
        .flatMap(([term, queryWeight]) => {
          const occupationWeight = occupation.vector.values[term];
          return occupationWeight === undefined
            ? []
            : [{ term, contribution: queryWeight * occupationWeight }];
        })
        .sort((left, right) => right.contribution - left.contribution);
      const dot = matchedTerms.reduce(
        (sum, match) => sum + match.contribution,
        0,
      );
      const denominator = queryVector.norm * occupation.vector.norm;
      return {
        stableId: occupation.stableId,
        title: occupation.title,
        score: denominator > 0 ? dot / denominator : 0,
        matchedTerms: matchedTerms.slice(0, 5),
      };
    })
    .filter((result) => result.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score || left.stableId.localeCompare(right.stableId),
    )
    .slice(0, Math.max(0, Math.min(limit, 100)));
}

export function evaluateRetrievalModel(
  model: RetrievalModel,
  records: VerifiedOccupationRecord[],
): RetrievalEvaluation {
  const evaluable = records.filter((record) => record.skills.length > 0);
  let top1 = 0;
  let recallAt5 = 0;
  for (const record of evaluable) {
    const results = retrieveOccupations(model, record.skills, 5);
    if (results[0]?.stableId === record.stableId) top1 += 1;
    if (results.some((result) => result.stableId === record.stableId))
      recallAt5 += 1;
  }
  const denominator = Math.max(evaluable.length, 1);
  return {
    evaluatedQueries: evaluable.length,
    top1Accuracy: top1 / denominator,
    recallAt5: recallAt5 / denominator,
    sourceCoverage:
      records.filter((record) => record.sourceVersionIds.length > 0).length /
      Math.max(records.length, 1),
  };
}

export function canPromoteRetrievalModel(
  model: RetrievalModel,
  evaluation: RetrievalEvaluation,
): { allowed: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (model.documentCount < 1_000)
    reasons.push("fewer than 1,000 verified occupation records");
  if (model.sourceVersionIds.length === 0)
    reasons.push("no approved source versions");
  if (evaluation.evaluatedQueries < 500)
    reasons.push("fewer than 500 evaluation queries");
  if (evaluation.recallAt5 < 0.8) reasons.push("recall@5 is below 0.80");
  if (evaluation.sourceCoverage < 1)
    reasons.push("source provenance coverage is incomplete");
  return { allowed: reasons.length === 0, reasons };
}
