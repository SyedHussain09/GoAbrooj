import { describe, expect, it } from "vitest";

import {
  canPromoteRetrievalModel,
  evaluateRetrievalModel,
  retrieveOccupations,
  trainVerifiedTfidfModel,
  type VerifiedOccupationRecord,
} from "./index";

const records: VerifiedOccupationRecord[] = [
  {
    stableId: "fixture:data-analyst",
    title: "Data analyst",
    description: "Test-only occupation fixture for tabular analysis.",
    skills: ["SQL", "data visualization", "statistics"],
    sourceVersionIds: ["fixture-source-version-a"],
  },
  {
    stableId: "fixture:customer-support",
    title: "Customer support specialist",
    description: "Test-only occupation fixture for customer communication.",
    skills: ["customer service", "communication", "case management"],
    sourceVersionIds: ["fixture-source-version-b"],
  },
];

describe("verified TF-IDF retrieval", () => {
  it("retrieves and explains the strongest matching occupation", () => {
    const model = trainVerifiedTfidfModel(records, {
      minimumRecords: 2,
      trainedAt: "2026-07-14T00:00:00.000Z",
    });
    const results = retrieveOccupations(model, ["SQL", "statistics"], 2);

    expect(results[0]?.stableId).toBe("fixture:data-analyst");
    expect(results[0]?.matchedTerms.map((term) => term.term)).toContain("sql");
    expect(model.datasetHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("evaluates deterministically but blocks fixture-sized promotion", () => {
    const model = trainVerifiedTfidfModel(records, { minimumRecords: 2 });
    const evaluation = evaluateRetrievalModel(model, records);
    const promotion = canPromoteRetrievalModel(model, evaluation);

    expect(evaluation.recallAt5).toBe(1);
    expect(promotion.allowed).toBe(false);
    expect(promotion.reasons).toContain(
      "fewer than 1,000 verified occupation records",
    );
  });

  it("refuses training data without provenance", () => {
    expect(() =>
      trainVerifiedTfidfModel([{ ...records[0]!, sourceVersionIds: [] }], {
        minimumRecords: 1,
      }),
    ).toThrow(/approved source version/);
  });
});
