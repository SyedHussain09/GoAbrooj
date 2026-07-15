import "server-only";

import { createClient } from "@supabase/supabase-js";

import {
  deriveEntitlement,
  RazorpayClient,
  type RazorpayPlan,
  type RazorpaySubscription,
} from "@goabrooj/payments";
import { inspectServerEnvironment } from "@goabrooj/config/server";

export type BillingPlanKey = "weekly" | "monthly";

export interface BillingConfiguration {
  mode: "test" | "live";
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  previousWebhookSecret: string | null;
  apiTimeoutMs: number;
  currency: string;
  trialDurationDays: number;
  trialRequiresMandate: boolean;
  plans: Record<
    BillingPlanKey,
    { providerPlanId: string; totalCount: number; expectedPeriod: string }
  >;
  supabaseUrl: string;
  supabaseSecretKey: string;
}

export type BillingConfigurationResult =
  | { configured: true; configuration: BillingConfiguration }
  | { configured: false };

export function getBillingConfiguration(): BillingConfigurationResult {
  const inspection = inspectServerEnvironment(process.env);
  if (!inspection.success) return { configured: false };
  const environment = inspection.environment;
  const required = [
    environment.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    environment.RAZORPAY_KEY_SECRET,
    environment.RAZORPAY_WEBHOOK_SECRET,
    environment.RAZORPAY_WEEKLY_PLAN_ID,
    environment.RAZORPAY_MONTHLY_PLAN_ID,
    environment.RAZORPAY_WEEKLY_TOTAL_COUNT,
    environment.RAZORPAY_MONTHLY_TOTAL_COUNT,
    environment.NEXT_PUBLIC_SUPABASE_URL,
    environment.SUPABASE_SECRET_KEY,
  ];
  if (required.some((value) => value === undefined)) {
    return { configured: false };
  }
  return {
    configured: true,
    configuration: {
      mode: environment.RAZORPAY_MODE,
      keyId: environment.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
      keySecret: environment.RAZORPAY_KEY_SECRET!,
      webhookSecret: environment.RAZORPAY_WEBHOOK_SECRET!,
      previousWebhookSecret:
        environment.RAZORPAY_PREVIOUS_WEBHOOK_SECRET ?? null,
      apiTimeoutMs: environment.RAZORPAY_API_TIMEOUT_MS,
      currency: environment.APP_DEFAULT_CURRENCY.toUpperCase(),
      trialDurationDays: environment.TRIAL_DURATION_DAYS,
      trialRequiresMandate: environment.TRIAL_REQUIRES_MANDATE,
      plans: {
        weekly: {
          providerPlanId: environment.RAZORPAY_WEEKLY_PLAN_ID!,
          totalCount: environment.RAZORPAY_WEEKLY_TOTAL_COUNT!,
          expectedPeriod: "weekly",
        },
        monthly: {
          providerPlanId: environment.RAZORPAY_MONTHLY_PLAN_ID!,
          totalCount: environment.RAZORPAY_MONTHLY_TOTAL_COUNT!,
          expectedPeriod: "monthly",
        },
      },
      supabaseUrl: environment.NEXT_PUBLIC_SUPABASE_URL!,
      supabaseSecretKey: environment.SUPABASE_SECRET_KEY!,
    },
  };
}

export function createRazorpayClient(configuration: BillingConfiguration) {
  return new RazorpayClient(configuration.keyId, configuration.keySecret, {
    timeoutMs: configuration.apiTimeoutMs,
  });
}

export function createBillingAdminClient(configuration: BillingConfiguration) {
  return createClient(
    configuration.supabaseUrl,
    configuration.supabaseSecretKey,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

export function assertProviderPlan(
  planKey: BillingPlanKey,
  plan: RazorpayPlan,
  configuration: BillingConfiguration,
): void {
  const expected = configuration.plans[planKey];
  if (
    plan.id !== expected.providerPlanId ||
    plan.period !== expected.expectedPeriod ||
    plan.item.currency !== configuration.currency
  ) {
    throw new Error(
      "Razorpay plan configuration does not match product policy.",
    );
  }
}

export function trialStartAt(
  configuration: BillingConfiguration,
  now = new Date(),
): number | undefined {
  if (
    !configuration.trialRequiresMandate ||
    configuration.trialDurationDays <= 0
  ) {
    return undefined;
  }
  return (
    Math.floor(now.getTime() / 1000) + configuration.trialDurationDays * 86_400
  );
}

export function unixToIso(value: number | null): string | null {
  return value === null ? null : new Date(value * 1000).toISOString();
}

export function snapshotRpcParameters(subscription: RazorpaySubscription) {
  const entitlement = deriveEntitlement({
    status: subscription.status,
    startAt: subscription.startAt,
    currentStart: subscription.currentStart,
    currentEnd: subscription.currentEnd,
    endAt: subscription.endAt,
    hasScheduledChanges: subscription.hasScheduledChanges,
    changeScheduledAt: subscription.changeScheduledAt,
    paidCount: subscription.paidCount,
  });
  return {
    providerStatus: subscription.status,
    startAt: unixToIso(subscription.startAt),
    currentStart: unixToIso(subscription.currentStart),
    currentEnd: unixToIso(subscription.currentEnd),
    endAt: unixToIso(subscription.endAt),
    chargeAt: unixToIso(subscription.chargeAt),
    paidCount: subscription.paidCount,
    remainingCount: subscription.remainingCount,
    hasScheduledChanges: subscription.hasScheduledChanges,
    changeScheduledAt: unixToIso(subscription.changeScheduledAt),
    cancelAtPeriodEnd: entitlement.state === "cancel_at_period_end",
    entitlementState: entitlement.state,
    validFrom: entitlement.validFrom?.toISOString() ?? null,
    validUntil: entitlement.validUntil?.toISOString() ?? null,
    closed: entitlement.closed,
  };
}

export function isSameOriginMutation(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const supplied = new URL(origin).origin;
    const requestUrl = new URL(request.url);
    const requestOrigin = requestUrl.origin;
    const configuredOrigin = new URL(
      process.env.NEXT_PUBLIC_APP_URL ?? requestOrigin,
    ).origin;
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim();
    const host = forwardedHost || request.headers.get("host")?.trim();
    const forwardedProtocol = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const protocol = forwardedProtocol || requestUrl.protocol.slice(0, -1);
    const transportOrigin = host
      ? new URL(`${protocol}://${host}`).origin
      : requestOrigin;
    return [requestOrigin, configuredOrigin, transportOrigin].includes(
      supplied,
    );
  } catch {
    return false;
  }
}

export function privateNoStoreHeaders(): HeadersInit {
  return {
    "cache-control": "private, no-store, max-age=0",
    "x-content-type-options": "nosniff",
  };
}
