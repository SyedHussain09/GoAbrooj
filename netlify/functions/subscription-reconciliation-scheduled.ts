import type { Config } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";

import {
  deriveEntitlement,
  RazorpayClient,
  type RazorpaySubscription,
} from "@goabrooj/payments";

interface LocalSubscription {
  id: string;
  provider_subscription_id: string;
  provider_plan_id: string;
}

function integerEnvironment(
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  const value = Number(process.env[name] ?? fallback);
  return Number.isInteger(value) && value >= minimum && value <= maximum
    ? value
    : fallback;
}

function iso(value: number | null) {
  return value === null ? null : new Date(value * 1_000).toISOString();
}

function snapshot(subscription: RazorpaySubscription) {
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
    p_provider_status: subscription.status,
    p_start_at: iso(subscription.startAt),
    p_current_start: iso(subscription.currentStart),
    p_current_end: iso(subscription.currentEnd),
    p_end_at: iso(subscription.endAt),
    p_charge_at: iso(subscription.chargeAt),
    p_paid_count: subscription.paidCount,
    p_remaining_count: subscription.remainingCount,
    p_has_scheduled_changes: subscription.hasScheduledChanges,
    p_change_scheduled_at: iso(subscription.changeScheduledAt),
    p_cancel_at_period_end: entitlement.state === "cancel_at_period_end",
    p_entitlement_state: entitlement.state,
    p_valid_from: entitlement.validFrom?.toISOString() ?? null,
    p_valid_until: entitlement.validUntil?.toISOString() ?? null,
    p_closed: entitlement.closed,
  };
}

export default async function subscriptionReconciliationScheduled() {
  if (process.env.BILLING_RECONCILIATION_ENABLED !== "true") {
    return Response.json({ status: "disabled" });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const providerMode = process.env.RAZORPAY_MODE ?? "test";
  if (!supabaseUrl || !supabaseSecretKey || !keyId || !keySecret) {
    return Response.json({ status: "misconfigured" }, { status: 503 });
  }
  if (!keyId.startsWith(`rzp_${providerMode}_`)) {
    return Response.json({ status: "mode_mismatch" }, { status: 503 });
  }

  const batchSize = integerEnvironment(
    "BILLING_RECONCILIATION_BATCH_SIZE",
    20,
    1,
    50,
  );
  const staleMinutes = integerEnvironment(
    "BILLING_RECONCILIATION_STALE_MINUTES",
    360,
    15,
    1_440,
  );
  const timeoutMs = integerEnvironment(
    "RAZORPAY_API_TIMEOUT_MS",
    10_000,
    1_000,
    25_000,
  );
  const staleBefore = new Date(
    Date.now() - staleMinutes * 60_000,
  ).toISOString();
  const supabase = createClient(supabaseUrl, supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("billing_subscriptions")
    .select("id,provider_subscription_id,provider_plan_id")
    .eq("provider", "razorpay")
    .eq("provider_mode", providerMode)
    .eq("creation_state", "provider_created")
    .is("closed_at", null)
    .not("provider_subscription_id", "is", null)
    .or(`last_reconciled_at.is.null,last_reconciled_at.lt.${staleBefore}`)
    .order("last_reconciled_at", { ascending: true, nullsFirst: true })
    .limit(batchSize);
  if (error) {
    return Response.json({ status: "query_failed" }, { status: 500 });
  }

  const razorpay = new RazorpayClient(keyId, keySecret, { timeoutMs });
  let reconciled = 0;
  let failed = 0;
  for (const local of (data ?? []) as LocalSubscription[]) {
    try {
      const provider = await razorpay.getSubscription(
        local.provider_subscription_id,
      );
      if (provider.planId !== local.provider_plan_id) {
        throw new Error("Provider plan mismatch.");
      }
      const { data: synced, error: syncError } = await supabase.rpc(
        "sync_razorpay_subscription_snapshot",
        { p_subscription_id: local.id, ...snapshot(provider) },
      );
      if (syncError || synced !== true)
        throw new Error("Snapshot sync failed.");
      reconciled += 1;
    } catch {
      failed += 1;
      await supabase
        .from("billing_subscriptions")
        .update({ last_error_code: "scheduled_reconciliation_failed" })
        .eq("id", local.id);
    }
  }

  return Response.json({
    status: failed > 0 ? "partial" : "complete",
    inspected: data?.length ?? 0,
    reconciled,
    failed,
  });
}

export const config: Config = { schedule: "23 * * * *" };
