import { describe, expect, it } from "vitest";

import type { EvidenceAnswer } from "./index";
import { validateAnswerCitations } from "./index";

const sourceVersionId = "10000000-0000-4000-8000-000000000001";

function answerFixture(): EvidenceAnswer {
  return {
    answer: "A reviewed statement.",
    jurisdiction: "AE",
    asOf: "2026-07-14T00:00:00.000Z",
    evidenceStatus: "verified",
    confidence: "high",
    claims: [
      {
        claimId: "20000000-0000-4000-8000-000000000001",
        text: "A reviewed statement.",
        factId: "30000000-0000-4000-8000-000000000001",
        risk: "high",
        jurisdiction: "AE",
        sourceVersionIds: [sourceVersionId],
      },
    ],
    sources: [
      {
        sourceId: "40000000-0000-4000-8000-000000000001",
        sourceVersionId,
        title: "Official fixture",
        authority: "Fixture authority",
        officialUrl: "https://u.ae/en/example",
        jurisdiction: "AE",
        tier: "A",
        publicationState: "published",
        publishedAt: null,
        effectiveAt: null,
        lastCheckedAt: "2026-07-14T00:00:00.000Z",
        freshness: "current",
      },
    ],
    assumptions: [],
    caveats: [],
    nextActions: [],
    unverifiedQuestions: [],
  };
}

describe("citation validation", () => {
  it("accepts a retrieved current Tier A citation", () => {
    expect(validateAnswerCitations(answerFixture())).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("rejects an invented citation", () => {
    const answer = answerFixture();
    answer.claims[0]!.sourceVersionIds = [
      "90000000-0000-4000-8000-000000000009",
    ];
    expect(validateAnswerCitations(answer).valid).toBe(false);
  });

  it("rejects stale high-risk evidence", () => {
    const answer = answerFixture();
    answer.sources[0]!.freshness = "stale";
    expect(validateAnswerCitations(answer).errors.join(" ")).toMatch(/stale/);
  });
});
