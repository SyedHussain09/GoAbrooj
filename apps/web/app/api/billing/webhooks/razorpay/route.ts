import { NextResponse } from "next/server";

import {
  normalizeRazorpayWebhook,
  RazorpayApiError,
  verifyRazorpayWebhook,
} from "@goabrooj/payments";
import {
  createBillingAdminClient,
  getBillingConfiguration,
  snapshotRpcParameters,
} from "@/lib/payments/server";

const MAX_WEBHOOK_BYTES = 256 * 1024;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const configurationResult = getBillingConfiguration();
  if (!configurationResult.configured) {
    return NextResponse.json(
      { status: "unavailable" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_WEBHOOK_BYTES) {
    return new Response(null, { status: 413 });
  }
  const rawBody = new Uint8Array(await request.arrayBuffer());
  if (rawBody.byteLength === 0 || rawBody.byteLength > MAX_WEBHOOK_BYTES) {
    return new Response(null, { status: 400 });
  }
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const eventId = request.headers.get("x-razorpay-event-id") ?? "";
  const { configuration } = configurationResult;
  const signatureValid =
    verifyRazorpayWebhook(rawBody, signature, configuration.webhookSecret) ||
    Boolean(
      configuration.previousWebhookSecret &&
      verifyRazorpayWebhook(
        rawBody,
        signature,
        configuration.previousWebhookSecret,
      ),
    );
  if (!signatureValid) return new Response(null, { status: 401 });

  let normalized;
  try {
    normalized = normalizeRazorpayWebhook(
      JSON.parse(new TextDecoder().decode(rawBody)) as unknown,
      eventId,
    );
  } catch (error) {
    const status = error instanceof RazorpayApiError ? error.status : 400;
    return new Response(null, {
      status: status >= 400 && status < 500 ? status : 400,
    });
  }
  const snapshot = snapshotRpcParameters(normalized.subscription);
  const billingReference =
    normalized.subscription.billingReference &&
    uuidPattern.test(normalized.subscription.billingReference)
      ? normalized.subscription.billingReference
      : null;
  const admin = createBillingAdminClient(configuration);
  const { data, error } = await admin.rpc("process_razorpay_webhook_event", {
    p_provider_event_id: normalized.eventId,
    p_event_type: normalized.eventType,
    p_provider_event_at: new Date(
      normalized.eventCreatedAt * 1000,
    ).toISOString(),
    p_provider_subscription_id: normalized.subscription.id,
    p_billing_reference: billingReference,
    p_provider_plan_id: normalized.subscription.planId,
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
    p_payment_id: normalized.payment?.id ?? null,
    p_payment_status: normalized.payment?.status ?? null,
    p_payment_amount: normalized.payment?.amount ?? null,
    p_payment_currency: normalized.payment?.currency ?? null,
    p_payment_captured: normalized.payment?.captured ?? null,
    p_normalized_payload: normalized,
  });
  if (error) return new Response(null, { status: 500 });
  const result = Array.isArray(data) ? data[0]?.result : data?.result;
  return NextResponse.json(
    { status: typeof result === "string" ? result : "accepted" },
    { headers: { "cache-control": "no-store" } },
  );
}
