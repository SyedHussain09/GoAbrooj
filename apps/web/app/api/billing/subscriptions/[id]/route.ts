import { NextResponse } from "next/server";

import {
  createBillingAdminClient,
  createRazorpayClient,
  getBillingConfiguration,
  privateNoStoreHeaders,
  snapshotRpcParameters,
} from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return new Response(null, { status: 404 });
  const configurationResult = getBillingConfiguration();
  if (!configurationResult.configured) {
    return NextResponse.json(
      { message: "Billing reconciliation is unavailable." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return new Response(null, { status: 503 });
  const { data: claimsData } = await supabase.auth.getClaims();
  if (typeof claimsData?.claims?.sub !== "string") {
    return new Response(null, { status: 401 });
  }
  const { data: local } = await supabase
    .from("billing_subscriptions")
    .select("id,provider_subscription_id")
    .eq("id", id)
    .maybeSingle();
  if (!local?.provider_subscription_id)
    return new Response(null, { status: 404 });
  const { configuration } = configurationResult;
  try {
    const subscription = await createRazorpayClient(
      configuration,
    ).getSubscription(local.provider_subscription_id);
    const snapshot = snapshotRpcParameters(subscription);
    const admin = createBillingAdminClient(configuration);
    const { data: synced, error } = await admin.rpc(
      "sync_razorpay_subscription_snapshot",
      {
        p_subscription_id: id,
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
        p_cancel_at_period_end: snapshot.cancelAtPeriodEnd,
        p_entitlement_state: snapshot.entitlementState,
        p_valid_from: snapshot.validFrom,
        p_valid_until: snapshot.validUntil,
        p_closed: snapshot.closed,
      },
    );
    if (error || synced !== true) throw new Error("sync failed");
    return NextResponse.json(
      {
        id,
        providerStatus: snapshot.providerStatus,
        entitlementState: snapshot.entitlementState,
        validUntil: snapshot.validUntil,
        cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
        reconciledAt: new Date().toISOString(),
      },
      { headers: privateNoStoreHeaders() },
    );
  } catch {
    return NextResponse.json(
      { message: "Provider status could not be reconciled." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
}
