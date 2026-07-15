import { describe, expect, it } from "vitest";

import { auditNetlifyBuildEnvironment } from "../../scripts/check-netlify-build-context.mjs";

describe("Netlify build context gate", () => {
  it("accepts a test-safe preview on a Netlify origin", () => {
    expect(
      auditNetlifyBuildEnvironment({
        APP_ENV: "preview",
        NEXT_PUBLIC_APP_URL: "https://goabrooj-preview.netlify.app",
        RAZORPAY_MODE: "test",
        NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_fixture",
      }),
    ).toEqual([]);
  });

  it("rejects the production domain in preview mode", () => {
    const issues = auditNetlifyBuildEnvironment({
      APP_ENV: "preview",
      NEXT_PUBLIC_APP_URL: "https://goabrooj.in",
      RAZORPAY_MODE: "test",
    });

    expect(issues.map((issue) => issue.key)).toContain("NEXT_PUBLIC_APP_URL");
  });

  it("rejects live Razorpay configuration in preview mode", () => {
    const issues = auditNetlifyBuildEnvironment({
      APP_ENV: "preview",
      NEXT_PUBLIC_APP_URL: "https://goabrooj-preview.netlify.app",
      RAZORPAY_MODE: "live",
      NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_live_fixture",
    });

    expect(issues.map((issue) => issue.key)).toEqual(
      expect.arrayContaining(["RAZORPAY_MODE", "NEXT_PUBLIC_RAZORPAY_KEY_ID"]),
    );
  });

  it("delegates production deployments to the full production gate", () => {
    const issues = auditNetlifyBuildEnvironment({
      APP_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://goabrooj.in",
    });

    expect(issues.map((issue) => issue.key)).toEqual(
      expect.arrayContaining(["RAZORPAY_MODE", "PRODUCTION_SECURITY_APPROVED"]),
    );
  });
});
