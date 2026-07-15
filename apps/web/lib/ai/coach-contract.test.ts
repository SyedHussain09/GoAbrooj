import { describe, expect, it } from "vitest";

import {
  coachResultSchema,
  isRestrictedCoachQuestion,
  normalizeCoachActions,
} from "./coach-contract";

describe("career coach contract", () => {
  it("accepts bounded structured coaching output", () => {
    expect(
      coachResultSchema.parse({
        summary: "Focus the transition on evidence you can demonstrate.",
        actions: ["Map current skills", "Build one portfolio example"],
        assumptions: ["You are exploring rather than applying today"],
        boundary: null,
      }).actions,
    ).toHaveLength(2);
  });

  it("fills safe optional fields when a provider omits them", () => {
    expect(
      coachResultSchema.parse({
        summary: "Build one proof asset at a time.",
        actions: ["Choose a problem", "Document the result"],
      }),
    ).toEqual({
      summary: "Build one proof asset at a time.",
      actions: ["Choose a problem", "Document the result"],
      assumptions: [],
      boundary: null,
    });
  });

  it("normalizes a provider's long combined action into bounded steps", () => {
    const actions = normalizeCoachActions([
      `1. Choose a customer problem and write a concise brief. ${"Document the evidence and result. ".repeat(18)} 2. Publish the finished case study.`,
    ]);
    expect(actions).toBeInstanceOf(Array);
    expect(actions).toHaveLength(5);
    expect(
      (actions as string[]).every((action) => action.length <= 240),
    ).toBe(true);
  });

  it("routes high-risk questions away from general coaching", () => {
    expect(isRestrictedCoachQuestion("Which visa should I apply for?")).toBe(
      true,
    );
    expect(
      isRestrictedCoachQuestion("Help me prepare for a product interview"),
    ).toBe(false);
  });
});
