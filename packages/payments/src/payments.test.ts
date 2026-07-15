import { describe, expect, it } from "vitest";

import { hmacSha256Hex } from "@goabrooj/security";

import {
  evaluatePromotion,
  verifyRazorpayCheckout,
  verifyRazorpayWebhook,
} from "./index";

const policy = {
  enabled: true,
  validFrom: null,
  expiresAt: null,
  maxGlobalRedemptions: 100,
  maxPerUser: 1,
  eligiblePlans: new Set(["weekly"]),
  durationDays: 7,
  newUsersOnly: false,
};

describe("payment integrity", () => {
  it("verifies the exact raw webhook bytes", () => {
    const body = new TextEncoder().encode('{"event":"fixture"}');
    const signature = hmacSha256Hex("fixture-only", body);
    expect(verifyRazorpayWebhook(body, signature, "fixture-only")).toBe(true);
    expect(
      verifyRazorpayWebhook(
        new TextEncoder().encode('{"event": "fixture"}'),
        signature,
        "fixture-only",
      ),
    ).toBe(false);
  });

  it("verifies Checkout against the server subscription id", () => {
    const signature = hmacSha256Hex(
      "fixture-only",
      "pay_fixture123|sub_server123",
    );
    expect(
      verifyRazorpayCheckout(
        "pay_fixture123",
        "sub_server123",
        signature,
        "fixture-only",
      ),
    ).toBe(true);
    expect(
      verifyRazorpayCheckout(
        "pay_fixture123",
        "sub_client_replacement",
        signature,
        "fixture-only",
      ),
    ).toBe(false);
  });

  it("grants promotion without a payment mandate", () => {
    expect(
      evaluatePromotion({
        code: "  hussainarooj ",
        now: new Date("2026-07-14T00:00:00Z"),
        planId: "weekly",
        isVerified: true,
        userRedemptions: 0,
        globalRedemptions: 0,
        isNewUser: true,
        policy,
      }),
    ).toMatchObject({ eligible: true, createsPaymentMandate: false });
  });

  it("rejects a duplicate redemption", () => {
    expect(
      evaluatePromotion({
        code: "HUSSAINAROOJ",
        now: new Date("2026-07-14T00:00:00Z"),
        planId: "weekly",
        isVerified: true,
        userRedemptions: 1,
        globalRedemptions: 0,
        isNewUser: true,
        policy,
      }),
    ).toEqual({ eligible: false, reason: "Account redemption limit reached." });
  });
});
