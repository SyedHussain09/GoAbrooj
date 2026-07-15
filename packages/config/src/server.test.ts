import { describe, expect, it } from "vitest";

import {
  assertNoPublicServerSecrets,
  inspectServerEnvironment,
  parseServerEnvironment,
} from "./server";

describe("server environment", () => {
  it("keeps integrations disabled by default", () => {
    const environment = parseServerEnvironment({});
    expect(environment.AI_ENABLED).toBe(false);
    expect(environment.NVIDIA_ENABLED).toBe(false);
    expect(environment.GROQ_ENABLED).toBe(false);
    expect(environment.RAG_ENABLED).toBe(false);
    expect(environment.GOOGLE_OAUTH_ENABLED).toBe(false);
    expect(environment.UPLOADS_ENABLED).toBe(false);
    expect(environment.MAX_UPLOAD_BYTES).toBe(10 * 1024 * 1024);
  });

  it("rejects a server secret exposed with a public name", () => {
    expect(() =>
      assertNoPublicServerSecrets({
        NEXT_PUBLIC_PAYMENT_SECRET: "not-a-real-value",
      }),
    ).toThrow(/Unsafe public environment/);
  });

  it("rejects a server secret duplicated into a public value", () => {
    expect(() =>
      assertNoPublicServerSecrets({
        NEXT_PUBLIC_APP_TOKEN: "same-non-secret-fixture",
        RAZORPAY_KEY_SECRET: "same-non-secret-fixture",
      }),
    ).toThrow(/duplicated/);
  });

  it("rejects partial Supabase configuration without returning its value", () => {
    const inspection = inspectServerEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "https://fixture.supabase.co",
    });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues).toEqual([
      {
        key: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        reason:
          "The Supabase project URL and publishable key must be configured together.",
      },
    ]);
    expect(JSON.stringify(inspection)).not.toContain("fixture.supabase.co");
  });

  it("requires complete Supabase configuration when uploads are enabled", () => {
    const inspection = inspectServerEnvironment({ UPLOADS_ENABLED: "true" });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues.map((issue) => issue.key)).toContain(
      "UPLOADS_ENABLED",
    );
  });

  it("keeps Google OAuth disabled until Supabase is configured", () => {
    const inspection = inspectServerEnvironment({
      GOOGLE_OAUTH_ENABLED: "true",
    });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues.map((issue) => issue.key)).toContain(
      "GOOGLE_OAUTH_ENABLED",
    );
  });

  it("accepts a pinned low-cost Groq provider policy", () => {
    const inspection = inspectServerEnvironment({
      AI_ENABLED: "true",
      AI_PRIMARY_PROVIDER: "groq",
      AI_FALLBACK_PROVIDERS: "",
      GROQ_ENABLED: "true",
      GROQ_API_KEY: "test-only-groq-key",
      GROQ_BASE_URL: "https://api.groq.com/openai/v1",
      GROQ_PRIMARY_MODEL: "openai/gpt-oss-20b",
      GROQ_FAST_MODEL: "openai/gpt-oss-20b",
      AI_DAILY_BUDGET_USD: "1",
    });
    expect(inspection.success).toBe(true);
  });

  it("rejects enabled AI without a complete provider", () => {
    const inspection = inspectServerEnvironment({
      AI_ENABLED: "true",
      AI_PRIMARY_PROVIDER: "groq",
      GROQ_ENABLED: "true",
    });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues.map((issue) => issue.key)).toEqual(
      expect.arrayContaining(["GROQ_API_KEY"]),
    );
  });

  it("rejects removed AI providers", () => {
    const inspection = inspectServerEnvironment({
      AI_PRIMARY_PROVIDER: "openrouter",
    });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues.map((issue) => issue.key)).toContain(
      "AI_PRIMARY_PROVIDER",
    );
  });

  it("requires private Supabase and NVIDIA embedding configuration for RAG", () => {
    const inspection = inspectServerEnvironment({ RAG_ENABLED: "true" });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues.map((issue) => issue.key)).toContain(
      "RAG_ENABLED",
    );
  });

  it("accepts an explicit non-secret Supabase fixture pair", () => {
    const inspection = inspectServerEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "https://fixture.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        "sb_publishable_test_fixture_not_a_secret",
      UPLOADS_ENABLED: "true",
    });
    expect(inspection.success).toBe(true);
  });

  it("rejects partial Razorpay configuration", () => {
    const inspection = inspectServerEnvironment({
      NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_fixturefixture",
    });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues.map((issue) => issue.key)).toContain(
      "RAZORPAY_KEY_SECRET",
    );
    expect(JSON.stringify(inspection)).not.toContain("fixturefixture");
  });

  it("accepts complete test-mode Razorpay configuration", () => {
    const inspection = inspectServerEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "https://fixture.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        "sb_publishable_test_fixture_not_a_secret",
      SUPABASE_SECRET_KEY: "eyJ0ZXN0IjoidHJ1ZSJ9.fixture.signature",
      NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_fixturefixture",
      RAZORPAY_KEY_SECRET: "test-only-key-secret",
      RAZORPAY_WEBHOOK_SECRET: "test-only-webhook-secret",
      RAZORPAY_WEEKLY_PLAN_ID: "plan_fixtureweekly",
      RAZORPAY_MONTHLY_PLAN_ID: "plan_fixturemonthly",
      RAZORPAY_WEEKLY_TOTAL_COUNT: "52",
      RAZORPAY_MONTHLY_TOTAL_COUNT: "12",
      TRIAL_REQUIRES_MANDATE: "true",
    });
    expect(inspection.success).toBe(true);
  });

  it("requires INR and distinct Razorpay signing secrets", () => {
    const inspection = inspectServerEnvironment({
      APP_DEFAULT_CURRENCY: "USD",
      NEXT_PUBLIC_SUPABASE_URL: "https://fixture.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        "sb_publishable_test_fixture_not_a_secret",
      SUPABASE_SECRET_KEY: "eyJ0ZXN0IjoidHJ1ZSJ9.fixture.signature",
      NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_fixturefixture",
      RAZORPAY_KEY_SECRET: "test-only-shared-secret",
      RAZORPAY_WEBHOOK_SECRET: "test-only-shared-secret",
      RAZORPAY_WEEKLY_PLAN_ID: "plan_fixtureweekly",
      RAZORPAY_MONTHLY_PLAN_ID: "plan_fixturemonthly",
      RAZORPAY_WEEKLY_TOTAL_COUNT: "52",
      RAZORPAY_MONTHLY_TOTAL_COUNT: "12",
    });
    expect(inspection.success).toBe(false);
    if (inspection.success) return;
    expect(inspection.issues.map((issue) => issue.key)).toEqual(
      expect.arrayContaining([
        "APP_DEFAULT_CURRENCY",
        "RAZORPAY_WEBHOOK_SECRET",
      ]),
    );
  });
});
