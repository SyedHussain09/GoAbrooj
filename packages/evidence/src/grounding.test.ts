import { describe, expect, it } from "vitest";

import {
  buildGroundedSelectionPrompt,
  createGroundedEvidenceAnswer,
  type RetrievedFact,
} from "./grounding";

const factId = "10000000-0000-4000-8000-000000000001";
const sourceVersionId = "20000000-0000-4000-8000-000000000002";

function facts(): RetrievedFact[] {
  return [
    {
      factId,
      jurisdiction: "AE",
      claim: "A reviewer-approved fixture claim.",
      risk: "high",
      hybridScore: 0.91,
      sources: [
        {
          sourceId: "30000000-0000-4000-8000-000000000003",
          sourceVersionId,
          title: "Official fixture",
          authority: "Fixture authority",
          officialUrl: "https://u.ae/en/fixture",
          jurisdiction: "AE",
          tier: "A",
          publicationState: "published",
          publishedAt: null,
          effectiveAt: null,
          lastCheckedAt: "2026-07-15T00:00:00.000Z",
          freshness: "current",
        },
      ],
    },
  ];
}

describe("grounded AI selection", () => {
  it("builds a data-only selection prompt without granting tools", () => {
    const prompt = JSON.parse(
      buildGroundedSelectionPrompt("What applies?", "AE", facts()),
    ) as Record<string, unknown>;
    expect(prompt).toMatchObject({
      jurisdiction: "AE",
      question: "What applies?",
    });
    expect(JSON.stringify(prompt)).toContain(factId);
    expect(prompt).not.toHaveProperty("tools");
  });

  it("turns selected IDs into exact reviewed claims and citations", () => {
    const answer = createGroundedEvidenceAnswer(
      "AE",
      facts(),
      JSON.stringify({ selectedFactIds: [factId] }),
      new Date("2026-07-15T00:00:00.000Z"),
    );
    expect(answer.evidenceStatus).toBe("verified");
    expect(answer.answer).toBe("A reviewer-approved fixture claim.");
    expect(answer.claims[0]?.sourceVersionIds).toEqual([sourceVersionId]);
  });

  it("fails closed when the model invents a fact ID", () => {
    const answer = createGroundedEvidenceAnswer(
      "AE",
      facts(),
      JSON.stringify({
        selectedFactIds: ["90000000-0000-4000-8000-000000000009"],
      }),
    );
    expect(answer.evidenceStatus).toBe("insufficient");
    expect(answer.claims).toEqual([]);
  });
});
