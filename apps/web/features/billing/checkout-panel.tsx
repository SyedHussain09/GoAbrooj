"use client";

import {
  ArrowRight,
  Check,
  CircleAlert,
  CreditCard,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import Script from "next/script";
import { useCallback, useEffect, useState } from "react";

interface BillingPlan {
  key: "weekly" | "monthly";
  name: string;
  description: string | null;
  amountSubunits: number;
  currency: string;
  displayPrice: string;
  period: string;
  interval: number;
  totalCount: number;
  trialDays: number;
  firstChargeRule: string;
  cancellation: "cycle_end";
}

interface CheckoutSession {
  billingSubscriptionId: string;
  checkout: {
    keyId: string;
    subscriptionId: string;
    name: string;
    description: string;
    planKey: "weekly" | "monthly";
    email?: string;
  };
  terms: {
    mode: "test" | "live";
    planName: string;
    amountSubunits: number;
    currency: string;
    displayPrice: string;
    period: string;
    interval: number;
    totalCount: number;
    startAt: string | null;
    firstChargeAt: string | null;
    cancellation: "cycle_end_only";
  };
}

interface BillingSubscription {
  id: string;
  plan_key: string;
  plan_name: string;
  price_amount_subunits: number;
  price_currency: string;
  billing_period: string;
  provider_status: string;
  entitlement_state: string;
  current_end: string | null;
  cancel_at_period_end: boolean;
  checkout_verified_at: string | null;
  creation_state: string;
  entitlement: {
    state: string;
    valid_from: string | null;
    valid_until: string | null;
    feature_set: string;
  } | null;
}

interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open(): void;
}

interface RazorpayOptions {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  prefill?: { email?: string };
  theme: { color: string };
  handler(response: RazorpaySuccess): void | Promise<void>;
  modal: { ondismiss(): void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

function dateTime(value: string | null): string {
  if (!value) return "Not supplied by Razorpay yet";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function BillingCheckoutPanel() {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<BillingSubscription[]>([]);
  const [plansState, setPlansState] = useState<
    "loading" | "available" | "unavailable"
  >("loading");
  const [scriptReady, setScriptReady] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [message, setMessage] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const loadSubscriptions = useCallback(async () => {
    const response = await fetch("/api/billing/subscriptions", {
      cache: "no-store",
    });
    if (response.status === 401) {
      setNeedsSignIn(true);
      setSubscriptions([]);
      return;
    }
    if (!response.ok) return;
    const payload = (await response.json()) as {
      subscriptions?: BillingSubscription[];
    };
    setNeedsSignIn(false);
    setSubscriptions(payload.subscriptions ?? []);
  }, []);

  useEffect(() => {
    void fetch("/api/billing/plans")
      .then(async (response) => {
        if (!response.ok) throw new Error("plans unavailable");
        const payload = (await response.json()) as { plans: BillingPlan[] };
        setPlans(payload.plans);
        setPlansState("available");
      })
      .catch(() => setPlansState("unavailable"));

    void fetch("/api/billing/subscriptions", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setNeedsSignIn(true);
          setSubscriptions([]);
          return;
        }
        if (!response.ok) return;
        const payload = (await response.json()) as {
          subscriptions?: BillingSubscription[];
        };
        setNeedsSignIn(false);
        setSubscriptions(payload.subscriptions ?? []);
      })
      .catch(() => undefined);
  }, []);

  async function prepareCheckout(plan: BillingPlan) {
    setBusy(plan.key);
    setMessage("");
    setSession(null);
    const storageKey = `goabrooj:billing-idempotency:${plan.key}`;
    const idempotencyKey =
      sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
    sessionStorage.setItem(storageKey, idempotencyKey);
    const response = await fetch("/api/billing/subscriptions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan: plan.key, idempotencyKey }),
    });
    const payload = (await response.json().catch(() => ({}))) as
      CheckoutSession | { message?: string };
    setBusy(null);
    if (response.status === 401) {
      setNeedsSignIn(true);
      setMessage("Sign in before authorizing a subscription.");
      return;
    }
    if (!response.ok || !("checkout" in payload)) {
      setMessage(
        "message" in payload && payload.message
          ? payload.message
          : "Checkout could not be prepared safely.",
      );
      return;
    }
    setSession(payload);
    setMessage(
      "Review the exact provider-backed terms below before opening Razorpay Checkout.",
    );
    await loadSubscriptions();
  }

  function openCheckout() {
    if (!session || !scriptReady || !window.Razorpay) {
      setMessage("Secure Checkout is still loading. Try again in a moment.");
      return;
    }
    const checkout = new window.Razorpay({
      key: session.checkout.keyId,
      subscription_id: session.checkout.subscriptionId,
      name: session.checkout.name,
      description: session.checkout.description,
      ...(session.checkout.email
        ? { prefill: { email: session.checkout.email } }
        : {}),
      theme: { color: "#087a62" },
      async handler(response) {
        setBusy("verify");
        const verification = await fetch("/api/billing/checkout/verify", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            paymentId: response.razorpay_payment_id,
            subscriptionId: response.razorpay_subscription_id,
            signature: response.razorpay_signature,
          }),
        });
        const payload = (await verification.json().catch(() => ({}))) as {
          message?: string;
        };
        setBusy(null);
        if (!verification.ok) {
          setMessage(payload.message ?? "Checkout verification failed.");
          return;
        }
        sessionStorage.removeItem(
          `goabrooj:billing-idempotency:${session.checkout.planKey}`,
        );
        setMessage(
          payload.message ??
            "Authorization is verified. Access waits for provider state.",
        );
        setSession(null);
        await loadSubscriptions();
      },
      modal: {
        ondismiss() {
          setMessage(
            "Checkout was closed. No browser state grants access; you can resume the same authorization safely.",
          );
        },
      },
    });
    checkout.open();
  }

  async function refreshSubscription(id: string) {
    setBusy(id);
    const response = await fetch(`/api/billing/subscriptions/${id}`, {
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    setBusy(null);
    setMessage(
      response.ok
        ? "Provider status and entitlement were reconciled."
        : (payload.message ?? "Provider status could not be refreshed."),
    );
    if (response.ok) await loadSubscriptions();
  }

  async function cancelSubscription(id: string) {
    if (
      !window.confirm(
        "Schedule cancellation at the end of the current billing cycle? Access continues only through the verified valid-until time.",
      )
    ) {
      return;
    }
    setBusy(id);
    const response = await fetch(`/api/billing/subscriptions/${id}/cancel`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cancelAtCycleEnd: true }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
      validUntil?: string | null;
    };
    setBusy(null);
    setMessage(
      response.ok
        ? `Cancellation is scheduled. Current verified access ends: ${dateTime(payload.validUntil ?? null)}.`
        : (payload.message ?? "Cancellation could not be confirmed."),
    );
    if (response.ok) await loadSubscriptions();
  }

  return (
    <section className="billing-console" aria-labelledby="billing-plans-title">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
        onError={() => setMessage("Razorpay Checkout could not be loaded.")}
      />

      <div className="billing-console-heading">
        <div>
          <span className="card-kicker">Provider-verified pricing</span>
          <h2 id="billing-plans-title">
            Choose only after the terms are clear.
          </h2>
        </div>
        <span className="configuration-state is-ready">
          <span /> Amounts come from Razorpay plans
        </span>
      </div>

      {plansState === "loading" && (
        <p className="billing-state" role="status">
          <LoaderCircle className="spinner" /> Verifying current plans…
        </p>
      )}
      {plansState === "unavailable" && (
        <div className="notice notice-warning" role="status">
          <CircleAlert />
          <div>
            <strong>Checkout is unavailable.</strong>
            <p>
              GoAbrooj will not display or charge an amount that cannot be
              verified from the configured Razorpay plan.
            </p>
          </div>
        </div>
      )}

      {plansState === "available" && (
        <div className="pricing-grid">
          {plans.map((plan) => (
            <article
              className={plan.key === "monthly" ? "pricing-featured" : ""}
              key={plan.key}
            >
              <small>
                {plan.key === "weekly" ? "Short focus" : "Deeper planning"}
              </small>
              <h3>{plan.name}</h3>
              <p className="billing-price">
                {plan.displayPrice}
                <span>
                  / {plan.interval > 1 ? `${plan.interval} ` : ""}
                  {plan.period}
                </span>
              </p>
              <ul>
                <li>
                  <Check /> Up to {plan.totalCount} configured billing cycles
                </li>
                <li>
                  <Check />
                  {plan.trialDays > 0
                    ? `${plan.trialDays}-day future-start trial after mandate authorization`
                    : "No trial is currently configured"}
                </li>
                <li>
                  <Check /> Cancellation is scheduled at cycle end
                </li>
              </ul>
              <p className="billing-fine-print">{plan.firstChargeRule}</p>
              <button
                className="button button-primary"
                type="button"
                disabled={busy !== null}
                onClick={() => void prepareCheckout(plan)}
              >
                {busy === plan.key ? (
                  <LoaderCircle className="spinner" />
                ) : (
                  <CreditCard />
                )}
                Review Checkout terms
              </button>
            </article>
          ))}
        </div>
      )}

      {session && (
        <div
          className="checkout-review"
          role="region"
          aria-label="Checkout terms"
        >
          <div>
            <span className="card-kicker">
              {session.terms.mode === "test" ? "Test mode" : "Live billing"}
            </span>
            <h3>Authorize {session.terms.planName}</h3>
          </div>
          <dl>
            <div>
              <dt>Recurring amount</dt>
              <dd>
                {session.terms.displayPrice} every{" "}
                {session.terms.interval > 1 ? `${session.terms.interval} ` : ""}
                {session.terms.period}
              </dd>
            </div>
            <div>
              <dt>Scheduled start</dt>
              <dd>{dateTime(session.terms.startAt)}</dd>
            </div>
            <div>
              <dt>First scheduled charge</dt>
              <dd>{dateTime(session.terms.firstChargeAt)}</dd>
            </div>
            <div>
              <dt>Maximum configured cycles</dt>
              <dd>{session.terms.totalCount}</dd>
            </div>
            <div>
              <dt>Cancellation</dt>
              <dd>At cycle end through the authenticated billing controls</dd>
            </div>
            <div>
              <dt>Usage</dt>
              <dd>
                Premium feature set; no usage meter or numeric fair-use quota is
                currently implemented
              </dd>
            </div>
          </dl>
          <p>
            Razorpay hosts payment authorization. GoAbrooj never receives or
            stores card details. Authorization alone does not grant access;
            verified provider state does.
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={openCheckout}
            disabled={!scriptReady || busy !== null}
          >
            Authorize in Razorpay <ArrowRight />
          </button>
        </div>
      )}

      {message && (
        <p className="form-message" role="status">
          {message}
        </p>
      )}
      {needsSignIn && (
        <p className="billing-sign-in">
          <a className="button button-secondary" href="/auth/sign-in">
            Sign in to subscribe
          </a>
        </p>
      )}

      {subscriptions.length > 0 && (
        <div className="billing-status-list">
          <div>
            <span className="card-kicker">Billing and usage status</span>
            <h3>Your server-verified subscriptions</h3>
          </div>
          {subscriptions.map((subscription) => (
            <article key={subscription.id}>
              <div>
                <strong>{subscription.plan_name}</strong>
                <span>
                  {subscription.entitlement_state.replaceAll("_", " ")}
                </span>
              </div>
              <dl>
                <div>
                  <dt>Provider state</dt>
                  <dd>{subscription.provider_status}</dd>
                </div>
                <div>
                  <dt>Checkout signature</dt>
                  <dd>
                    {subscription.checkout_verified_at
                      ? "verified"
                      : "awaiting verification"}
                  </dd>
                </div>
                <div>
                  <dt>Premium access until</dt>
                  <dd>
                    {dateTime(subscription.entitlement?.valid_until ?? null)}
                  </dd>
                </div>
                <div>
                  <dt>Usage meter</dt>
                  <dd>Not configured; no hidden numeric quota</dd>
                </div>
              </dl>
              <div className="billing-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={busy !== null}
                  onClick={() => void refreshSubscription(subscription.id)}
                >
                  <RefreshCw
                    className={busy === subscription.id ? "spinner" : ""}
                  />
                  Refresh provider status
                </button>
                {!subscription.cancel_at_period_end &&
                  !["cancelled", "expired"].includes(
                    subscription.entitlement_state,
                  ) && (
                    <button
                      type="button"
                      className="button button-secondary"
                      disabled={busy !== null}
                      onClick={() => void cancelSubscription(subscription.id)}
                    >
                      Cancel at cycle end
                    </button>
                  )}
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="billing-integrity-note">
        <ShieldCheck />
        <p>
          Subscription price never changes recommendation rank, source order, or
          factual conclusions. Billing and evidence remain separate systems.
        </p>
      </div>
    </section>
  );
}
