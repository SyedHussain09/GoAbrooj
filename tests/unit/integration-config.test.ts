import { describe, expect, it } from "vitest";

import {
  parseEnvironmentFile,
  validateIntegrationEnvironment,
} from "../../scripts/verify-live-integrations.mjs";

const validEnvironment = {
  NEXT_PUBLIC_SUPABASE_URL: "https://fixture.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  SUPABASE_SECRET_KEY: "sb_secret_fixture_value",
  SUPABASE_DB_URL: "postgresql://fixture.invalid/postgres",
  RAZORPAY_MODE: "test",
  NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_fixture",
  RAZORPAY_KEY_SECRET: "fixture-secret-long-enough",
  RAZORPAY_WEBHOOK_SECRET: "fixture-webhook-secret",
  RAZORPAY_WEEKLY_PLAN_ID: "plan_weekly_fixture",
  RAZORPAY_MONTHLY_PLAN_ID: "plan_monthly_fixture",
  RAZORPAY_WEEKLY_TOTAL_COUNT: "52",
  RAZORPAY_MONTHLY_TOTAL_COUNT: "12",
};

describe("live integration configuration", () => {
  it("parses comments, exports, and quoted values without interpolation", () => {
    expect(
      parseEnvironmentFile(`
# fixture only
export RAZORPAY_MODE=test
NEXT_PUBLIC_SUPABASE_URL="https://fixture.supabase.co"
`),
    ).toEqual({
      RAZORPAY_MODE: "test",
      NEXT_PUBLIC_SUPABASE_URL: "https://fixture.supabase.co",
    });
  });

  it("accepts a complete test-mode integration configuration", () => {
    expect(validateIntegrationEnvironment(validEnvironment).errors).toEqual([]);
  });

  it("accepts staged Supabase-only verification without Razorpay values", () => {
    expect(
      validateIntegrationEnvironment(
        {
          NEXT_PUBLIC_SUPABASE_URL: validEnvironment.NEXT_PUBLIC_SUPABASE_URL,
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
            validEnvironment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
          SUPABASE_SECRET_KEY: validEnvironment.SUPABASE_SECRET_KEY,
          SUPABASE_DB_URL: validEnvironment.SUPABASE_DB_URL,
        },
        { supabaseOnly: true },
      ).errors,
    ).toEqual([]);
  });

  it("rejects a public Supabase key reused as the server secret", () => {
    const result = validateIntegrationEnvironment({
      ...validEnvironment,
      SUPABASE_SECRET_KEY:
        validEnvironment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    });
    expect(result.errors).toContain(
      "Supabase public and secret keys must be different.",
    );
  });

  it("rejects a Razorpay key from the wrong mode", () => {
    const result = validateIntegrationEnvironment({
      ...validEnvironment,
      RAZORPAY_MODE: "live",
    });
    expect(result.errors).toContain(
      "Razorpay key ID does not match RAZORPAY_MODE.",
    );
  });

  it("requires a distinct Razorpay webhook signing secret", () => {
    const result = validateIntegrationEnvironment({
      ...validEnvironment,
      RAZORPAY_WEBHOOK_SECRET: validEnvironment.RAZORPAY_KEY_SECRET,
    });
    expect(result.errors).toContain("Use a distinct Razorpay webhook secret.");
  });
});
