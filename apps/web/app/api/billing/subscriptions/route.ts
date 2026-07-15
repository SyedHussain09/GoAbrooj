import { NextResponse } from "next/server";
import { z } from "zod";

import {
  RazorpayApiError,
  type RazorpayPlan,
  type RazorpaySubscription,
} from "@goabrooj/payments";
import { readBoundedJsonRequest } from "@goabrooj/security";
import {
  assertProviderPlan,
  createBillingAdminClient,
  createRazorpayClient,
  getBillingConfiguration,
  isSameOriginMutation,
  privateNoStoreHeaders,
  snapshotRpcParameters,
  trialStartAt,
} from "@/lib/payments/server";
import {
  createServerSupabaseClient,
  getAuthContext,
} from "@/lib/supabase/server";

const createSubscriptionSchema = z.object({
  plan: z.enum(["weekly", "monthly"]),
  idempotencyKey: z
    .string()
    .min(16)
    .max(100)
    .regex(/^[A-Za-z0-9._:-]+$/),
});

interface Reservation {
  subscription_id: string;
  is_new: boolean;
  same_idempotency_key: boolean;
  creation_state:
    "reserved" | "provider_created" | "creation_failed" | "creation_unknown";
  provider_subscription_id: string | null;
  existing_plan_key: string;
}

function checkoutResponse(input: {
  localId: string;
  providerSubscriptionId: string;
  keyId: string;
  planKey: "weekly" | "monthly";
  providerPlan: RazorpayPlan;
  subscription: RazorpaySubscription;
  totalCount: number;
  mode: "test" | "live";
  email?: string;
}) {
  const firstChargeAt =
    input.subscription.chargeAt ?? input.subscription.startAt;
  return {
    billingSubscriptionId: input.localId,
    checkout: {
      keyId: input.keyId,
      subscriptionId: input.providerSubscriptionId,
      name: "GoAbrooj",
      description: input.providerPlan.item.name,
      planKey: input.planKey,
      ...(input.email ? { email: input.email } : {}),
    },
    terms: {
      mode: input.mode,
      planName: input.providerPlan.item.name,
      amountSubunits: input.providerPlan.item.amount,
      currency: input.providerPlan.item.currency,
      displayPrice: new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: input.providerPlan.item.currency,
      }).format(input.providerPlan.item.amount / 100),
      period: input.providerPlan.period,
      interval: input.providerPlan.interval,
      totalCount: input.totalCount,
      startAt:
        input.subscription.startAt === null
          ? null
          : new Date(input.subscription.startAt * 1000).toISOString(),
      firstChargeAt:
        firstChargeAt === null
          ? null
          : new Date(firstChargeAt * 1000).toISOString(),
      cancellation: "cycle_end_only",
    },
  };
}

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { status: "unavailable", subscriptions: [] },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") {
    return NextResponse.json(
      { status: "unauthenticated", subscriptions: [] },
      { status: 401, headers: privateNoStoreHeaders() },
    );
  }
  const [{ data: subscriptions, error }, { data: entitlements }] =
    await Promise.all([
      supabase
        .from("billing_subscriptions")
        .select(
          "id,plan_key,plan_name,price_amount_subunits,price_currency,billing_period,billing_interval,provider_status,entitlement_state,start_at,current_start,current_end,end_at,cancel_at_period_end,checkout_verified_at,creation_state,created_at,updated_at",
        )
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("billing_entitlements")
        .select("subscription_id,state,valid_from,valid_until,feature_set")
        .order("updated_at", { ascending: false })
        .limit(20),
    ]);
  if (error) {
    return NextResponse.json(
      { status: "unavailable", subscriptions: [] },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
  const entitlementBySubscription = new Map(
    (entitlements ?? []).map((item) => [item.subscription_id, item]),
  );
  return NextResponse.json(
    {
      status: "available",
      subscriptions: (subscriptions ?? []).map((subscription) => ({
        ...subscription,
        entitlement: entitlementBySubscription.get(subscription.id) ?? null,
      })),
    },
    { headers: privateNoStoreHeaders() },
  );
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { message: "The billing request origin was rejected." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  const body = await readBoundedJsonRequest(request, 4_096);
  if (!body.success) {
    return NextResponse.json(
      { message: "A small JSON billing request is required." },
      { status: body.status, headers: privateNoStoreHeaders() },
    );
  }
  const parsed = createSubscriptionSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose a valid billing plan and retry token." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  }
  const configurationResult = getBillingConfiguration();
  if (!configurationResult.configured) {
    return NextResponse.json(
      { message: "Billing is not configured." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
  const auth = await getAuthContext();
  if (auth.status !== "authenticated") {
    return NextResponse.json(
      { message: "Sign in before starting Checkout." },
      { status: 401, headers: privateNoStoreHeaders() },
    );
  }
  const { configuration } = configurationResult;
  const { plan: planKey, idempotencyKey } = parsed.data;
  const planPolicy = configuration.plans[planKey];
  const razorpay = createRazorpayClient(configuration);
  let providerPlan;
  try {
    providerPlan = await razorpay.getPlan(planPolicy.providerPlanId);
    assertProviderPlan(planKey, providerPlan, configuration);
  } catch {
    return NextResponse.json(
      { message: "The selected provider plan could not be verified." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }

  const admin = createBillingAdminClient(configuration);
  const { data: reservationData, error: reservationError } = await admin.rpc(
    "reserve_razorpay_subscription",
    {
      p_user_id: auth.userId,
      p_provider_mode: configuration.mode,
      p_provider_plan_id: providerPlan.id,
      p_plan_key: planKey,
      p_plan_name: providerPlan.item.name,
      p_price_amount_subunits: providerPlan.item.amount,
      p_price_currency: providerPlan.item.currency,
      p_billing_period: providerPlan.period,
      p_billing_interval: providerPlan.interval,
      p_total_count: planPolicy.totalCount,
      p_idempotency_key: idempotencyKey,
    },
  );
  const reservation = (
    Array.isArray(reservationData) ? reservationData[0] : reservationData
  ) as Reservation | null;
  if (reservationError || !reservation) {
    return NextResponse.json(
      { message: "A safe billing reservation could not be created." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }

  if (!reservation.is_new) {
    if (!reservation.same_idempotency_key) {
      return NextResponse.json(
        {
          message:
            "An existing subscription must be cancelled or completed before starting another.",
          existingSubscriptionId: reservation.subscription_id,
        },
        { status: 409, headers: privateNoStoreHeaders() },
      );
    }
    if (
      reservation.creation_state === "provider_created" &&
      reservation.provider_subscription_id
    ) {
      try {
        const existingProviderSubscription = await razorpay.getSubscription(
          reservation.provider_subscription_id,
        );
        if (existingProviderSubscription.planId !== providerPlan.id) {
          throw new Error("provider plan mismatch");
        }
        return NextResponse.json(
          checkoutResponse({
            localId: reservation.subscription_id,
            providerSubscriptionId: reservation.provider_subscription_id,
            keyId: configuration.keyId,
            planKey,
            providerPlan,
            subscription: existingProviderSubscription,
            totalCount: planPolicy.totalCount,
            mode: configuration.mode,
            email: auth.email,
          }),
          { headers: privateNoStoreHeaders() },
        );
      } catch {
        return NextResponse.json(
          { message: "Existing provider status could not be reconciled." },
          { status: 503, headers: privateNoStoreHeaders() },
        );
      }
    }
    return NextResponse.json(
      {
        message:
          reservation.creation_state === "creation_unknown"
            ? "The provider outcome is uncertain. Support reconciliation is required before retrying."
            : "Subscription creation is already in progress or previously failed.",
      },
      { status: 409, headers: privateNoStoreHeaders() },
    );
  }

  try {
    const startAt = trialStartAt(configuration);
    const subscription = await razorpay.createSubscription({
      planId: providerPlan.id,
      totalCount: planPolicy.totalCount,
      billingReference: reservation.subscription_id,
      ...(startAt === undefined ? {} : { startAt }),
    });
    const snapshot = snapshotRpcParameters(subscription);
    const { data: completed, error: completionError } = await admin.rpc(
      "complete_razorpay_subscription_creation",
      {
        p_subscription_id: reservation.subscription_id,
        p_provider_subscription_id: subscription.id,
        p_provider_status: snapshot.providerStatus,
        p_start_at: snapshot.startAt,
        p_current_start: snapshot.currentStart,
        p_current_end: snapshot.currentEnd,
        p_end_at: snapshot.endAt,
        p_charge_at: snapshot.chargeAt,
        p_paid_count: snapshot.paidCount,
        p_remaining_count: snapshot.remainingCount,
        p_has_scheduled_changes: snapshot.hasScheduledChanges,
        p_change_scheduled_at: snapshot.changeScheduledAt,
        p_entitlement_state: snapshot.entitlementState,
        p_valid_from: snapshot.validFrom,
        p_valid_until: snapshot.validUntil,
        p_closed: snapshot.closed,
      },
    );
    if (completionError || completed !== true) {
      await admin.rpc("mark_razorpay_subscription_creation_failure", {
        p_subscription_id: reservation.subscription_id,
        p_error_code: "local_reconciliation_required",
        p_outcome_unknown: true,
      });
      return NextResponse.json(
        {
          message:
            "The provider subscription exists but local reconciliation is required.",
        },
        { status: 503, headers: privateNoStoreHeaders() },
      );
    }
    return NextResponse.json(
      checkoutResponse({
        localId: reservation.subscription_id,
        providerSubscriptionId: subscription.id,
        keyId: configuration.keyId,
        planKey,
        providerPlan,
        subscription,
        totalCount: planPolicy.totalCount,
        mode: configuration.mode,
        email: auth.email,
      }),
      { status: 201, headers: privateNoStoreHeaders() },
    );
  } catch (error) {
    const providerError =
      error instanceof RazorpayApiError
        ? error
        : new RazorpayApiError(
            "Provider subscription creation failed.",
            0,
            "provider_creation_failed",
            true,
          );
    await admin.rpc("mark_razorpay_subscription_creation_failure", {
      p_subscription_id: reservation.subscription_id,
      p_error_code: providerError.code,
      p_outcome_unknown: providerError.outcomeUnknown,
    });
    return NextResponse.json(
      {
        message: providerError.outcomeUnknown
          ? "The provider outcome is uncertain. Do not retry until it is reconciled."
          : "Razorpay rejected subscription creation. Review billing configuration before retrying.",
      },
      {
        status: providerError.outcomeUnknown ? 503 : 422,
        headers: privateNoStoreHeaders(),
      },
    );
  }
}
