import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyRazorpayCheckout } from "@goabrooj/payments";
import { readBoundedJsonRequest } from "@goabrooj/security";
import {
  createBillingAdminClient,
  getBillingConfiguration,
  isSameOriginMutation,
  privateNoStoreHeaders,
} from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const checkoutSchema = z.object({
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  subscriptionId: z.string().regex(/^sub_[A-Za-z0-9]+$/),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { message: "The verification request origin was rejected." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  const body = await readBoundedJsonRequest(request, 4_096);
  if (!body.success) {
    return NextResponse.json(
      { message: "A small JSON verification request is required." },
      { status: body.status, headers: privateNoStoreHeaders() },
    );
  }
  const parsed = checkoutSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Checkout verification data is invalid." },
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
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { message: "Secure billing storage is unavailable." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") {
    return NextResponse.json(
      { message: "Sign in before verifying Checkout." },
      { status: 401, headers: privateNoStoreHeaders() },
    );
  }
  const { paymentId, subscriptionId, signature } = parsed.data;
  const { data: owned } = await supabase
    .from("billing_subscriptions")
    .select("id,provider_subscription_id")
    .eq("provider_subscription_id", subscriptionId)
    .maybeSingle();
  if (!owned?.provider_subscription_id) {
    return NextResponse.json(
      { message: "The subscription does not belong to this account." },
      { status: 404, headers: privateNoStoreHeaders() },
    );
  }
  const { configuration } = configurationResult;
  if (
    !verifyRazorpayCheckout(
      paymentId,
      owned.provider_subscription_id,
      signature,
      configuration.keySecret,
    )
  ) {
    return NextResponse.json(
      { message: "Checkout verification failed." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  }
  const admin = createBillingAdminClient(configuration);
  const { data: recorded, error } = await admin.rpc(
    "record_razorpay_checkout_verification",
    {
      p_user_id: userId,
      p_provider_subscription_id: owned.provider_subscription_id,
      p_provider_payment_id: paymentId,
    },
  );
  if (error || recorded !== true) {
    return NextResponse.json(
      { message: "Checkout could not be recorded safely." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }
  return NextResponse.json(
    {
      status: "verified_pending_provider_state",
      message:
        "Checkout authenticity is confirmed. Entitlement follows verified webhook or reconciled provider state.",
    },
    { headers: privateNoStoreHeaders() },
  );
}
