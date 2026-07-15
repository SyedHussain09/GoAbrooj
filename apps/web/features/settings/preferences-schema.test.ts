import { describe, expect, it } from "vitest";

import { preferencesSchema } from "./preferences-schema";

describe("preference updates", () => {
  it("accepts only the three bounded boolean controls", () => {
    expect(
      preferencesSchema.parse({
        reducedMotion: true,
        emailServiceMessages: false,
        emailMarketing: false,
      }),
    ).toEqual({
      reducedMotion: true,
      emailServiceMessages: false,
      emailMarketing: false,
    });
    expect(preferencesSchema.safeParse({ emailMarketing: "yes" }).success).toBe(
      false,
    );
  });
});
