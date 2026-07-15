import { NextResponse } from "next/server";
import { z } from "zod";

import { readBoundedJsonRequest } from "@goabrooj/security";

import {
  createBillingAdminClient,
  createRazorpayClient,
  getBillingConfiguration,
  isSameOriginMutation,
  privateNoStoreHeaders,
  snapshotRpcParameters,
} from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const cancelSchema = z.object({ cancelAtCycleEnd: z.literal(true) });

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginMutation(request))
    return new Response(null, { status: 403 });
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return new Response(null, { status: 404 });
  const body = await readBoundedJsonRequest(request, 1_024);
  if (!body.success) {
    return NextResponse.json(
      { message: "A small JSON cancellation request is required." },
      { status: body.status, headers: privateNoStoreHeaders() },
    );
  }
  const parsed = cancelSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Launch cancellation must be scheduled at cycle end." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  }
  const configurationResult = getBillingConfiguration();
  if (!configurationResult.configured)
    return new Response(null, { status: 503 });
  const supabase = await createServerSupabaseClient();
  if (!supabase) return new Response(null, { status: 503 });
  const { data: claimsData } = await supabase.auth.getClaims();
  if (typeof claimsData?.claims?.sub !== "string") {
    return new Response(null, { status: 401 });
  }
  const { data: local } = await supabase
    .from("billing_subscriptions")
    .select("id,provider_subscription_id,closed_at")
    .eq("id", id)
    .maybeSingle();
  if (!local?.provider_subscription_id)
    return new Response(null, { status: 404 });
  if (local.closed_at) {
    return NextResponse.json(
      { message: "This subscription is already closed." },
      { status: 409, headers: privateNoStoreHeaders() },
    );
  }
  const { configuration } = configurationResult;
  try {
    const subscription = await createRazorpayClient(
      configuration,
    ).cancelSubscription(local.provider_subscription_id, true);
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
        p_cancel_at_period_end: true,
        p_entitlement_state: snapshot.entitlementState,
        p_valid_from: snapshot.validFrom,
        p_valid_until: snapshot.validUntil,
        p_closed: snapshot.closed,
      },
    );
    if (error || synced !== true) throw new Error("sync failed");
    return NextResponse.json(
      {
        status: snapshot.closed ? "cancelled" : "cancel_at_period_end",
        validUntil: snapshot.validUntil,
      },
      { headers: privateNoStoreHeaders() },
    );
  } catch {
    return NextResponse.json(
      { message: "Cancellation could not be confirmed with Razorpay." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
}
