import { describe, expect, it } from "vitest";

import { auditProductionEnvironment } from "../../scripts/check-production-config.mjs";

const now = new Date("2026-07-15T12:00:00.000Z");

function productionFixture(
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    APP_ENV: "production",
    NEXT_PUBLIC_APP_URL: "https://goabrooj.in",
    NEXT_PUBLIC_SUPABASE_URL: "https://fixture.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture_not_a_secret",
    SUPABASE_SECRET_KEY: "synthetic-supabase-server-credential",
    APP_DEFAULT_CURRENCY: "INR",
    RAZORPAY_MODE: "live",
    NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_live_fixture",
    RAZORPAY_KEY_SECRET: "fixture-razorpay-key-secret",
    RAZORPAY_WEBHOOK_SECRET: "fixture-webhook-signing-secret",
    RAZORPAY_WEEKLY_PLAN_ID: "plan_fixture_weekly",
    RAZORPAY_MONTHLY_PLAN_ID: "plan_fixture_monthly",
    RAZORPAY_WEEKLY_TOTAL_COUNT: "52",
    RAZORPAY_MONTHLY_TOTAL_COUNT: "12",
    BILLING_RECONCILIATION_ENABLED: "true",
    OBSERVABILITY_ENABLED: "true",
    LOG_LEVEL: "info",
    AI_ALLOW_SENSITIVE_DOCUMENTS: "false",
    PRODUCTION_SECRETS_ROTATED_AT: "2026-07-15",
    PRODUCTION_COUNTRY_PACKS_APPROVED: "true",
    PRODUCTION_LEGAL_APPROVED: "true",
    PRODUCTION_PAYMENTS_APPROVED: "true",
    PRODUCTION_SECURITY_APPROVED: "true",
    PRODUCTION_OPERATIONS_APPROVED: "true",
    ...overrides,
  };
}

describe("production configuration gate", () => {
  it("accepts an explicitly approved and separated production configuration", () => {
    expect(auditProductionEnvironment(productionFixture(), now)).toEqual([]);
  });

  it("fails closed for development and test-payment configuration", () => {
    const issues = auditProductionEnvironment(
      productionFixture({
        APP_ENV: "development",
        RAZORPAY_MODE: "test",
        NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_fixture",
      }),
      now,
    );
    expect(issues.map((issue) => issue.key)).toEqual(
      expect.arrayContaining([
        "APP_ENV",
        "RAZORPAY_MODE",
        "NEXT_PUBLIC_RAZORPAY_KEY_ID",
      ]),
    );
  });

  it("requires explicit approval for every enabled high-risk feature", () => {
    const issues = auditProductionEnvironment(
      productionFixture({
        AI_ENABLED: "true",
        RAG_ENABLED: "true",
        UPLOADS_ENABLED: "true",
        SOURCE_REFRESH_ENABLED: "true",
      }),
      now,
    );
    expect(issues.map((issue) => issue.key)).toEqual(
      expect.arrayContaining([
        "PRODUCTION_AI_APPROVED",
        "PRODUCTION_UPLOADS_APPROVED",
        "PRODUCTION_SOURCE_PIPELINE_APPROVED",
      ]),
    );
  });

  it("rejects stale rotation attestations and reused server secrets", () => {
    const issues = auditProductionEnvironment(
      productionFixture({
        PRODUCTION_SECRETS_ROTATED_AT: "2025-01-01",
        RAZORPAY_WEBHOOK_SECRET: "fixture-razorpay-key-secret",
      }),
      now,
    );
    expect(issues.map((issue) => issue.key)).toEqual(
      expect.arrayContaining([
        "PRODUCTION_SECRETS_ROTATED_AT",
        "server_secret_separation",
      ]),
    );
  });
});
