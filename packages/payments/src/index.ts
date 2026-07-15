import { hmacSha256Hex, timingSafeHexEqual } from "@goabrooj/security";

export * from "./razorpay";
export * from "./state";

export type EntitlementState =
  | "trialing"
  | "authorization_pending"
  | "active"
  | "past_due"
  | "grace_period"
  | "pause_pending"
  | "paused"
  | "cancel_at_period_end"
  | "cancelled"
  | "expired"
  | "promotional";

export function verifyRazorpayWebhook(
  rawBody: Uint8Array,
  signature: string,
  webhookSecret: string,
): boolean {
  return timingSafeHexEqual(hmacSha256Hex(webhookSecret, rawBody), signature);
}

export function verifyRazorpayCheckout(
  paymentId: string,
  serverSubscriptionId: string,
  signature: string,
  keySecret: string,
): boolean {
  const expected = hmacSha256Hex(
    keySecret,
    `${paymentId}|${serverSubscriptionId}`,
  );
  return timingSafeHexEqual(expected, signature);
}

export const PROMOTION_CODE = "HUSSAINAROOJ";

export function normalizePromotionCode(input: string): string {
  return input.trim().toUpperCase();
}

export interface PromotionPolicy {
  enabled: boolean;
  validFrom: Date | null;
  expiresAt: Date | null;
  maxGlobalRedemptions: number | null;
  maxPerUser: number;
  eligiblePlans: ReadonlySet<string>;
  durationDays: number;
  newUsersOnly: boolean;
}

export type PromotionDecision =
  | { eligible: true; expiresAt: Date; createsPaymentMandate: false }
  | { eligible: false; reason: string };

export function evaluatePromotion(input: {
  code: string;
  now: Date;
  planId: string;
  isVerified: boolean;
  userRedemptions: number;
  globalRedemptions: number;
  isNewUser: boolean;
  policy: PromotionPolicy;
}): PromotionDecision {
  const { policy } = input;
  if (!input.isVerified)
    return { eligible: false, reason: "A verified account is required." };
  if (!policy.enabled)
    return { eligible: false, reason: "Promotion is disabled." };
  if (normalizePromotionCode(input.code) !== PROMOTION_CODE) {
    return { eligible: false, reason: "Promotion code is invalid." };
  }
  if (policy.validFrom && input.now < policy.validFrom) {
    return { eligible: false, reason: "Promotion is not active yet." };
  }
  if (policy.expiresAt && input.now >= policy.expiresAt) {
    return { eligible: false, reason: "Promotion has expired." };
  }
  if (!policy.eligiblePlans.has(input.planId)) {
    return { eligible: false, reason: "Plan is not eligible." };
  }
  if (input.userRedemptions >= policy.maxPerUser) {
    return { eligible: false, reason: "Account redemption limit reached." };
  }
  if (
    policy.maxGlobalRedemptions !== null &&
    input.globalRedemptions >= policy.maxGlobalRedemptions
  ) {
    return { eligible: false, reason: "Promotion redemption limit reached." };
  }
  if (policy.newUsersOnly && !input.isNewUser) {
    return { eligible: false, reason: "Promotion is limited to new accounts." };
  }

  const expiresAt = new Date(input.now);
  expiresAt.setUTCDate(expiresAt.getUTCDate() + policy.durationDays);
  return { eligible: true, expiresAt, createsPaymentMandate: false };
}
