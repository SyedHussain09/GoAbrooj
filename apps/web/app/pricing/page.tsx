import type { Metadata } from "next";

import { ContentPage } from "@/components/content-page";
import { BillingCheckoutPanel } from "@/features/billing/checkout-panel";

export const metadata: Metadata = {
  title: "Affordable Career Guidance Plans",
  description:
    "Review GoAbrooj weekly and monthly career-guidance subscription terms, verified provider prices, cancellation, and billing safeguards.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <ContentPage
      eyebrow="Transparent subscriptions"
      title="Clear terms before any authorization."
      intro="Weekly and monthly plan amounts are fetched from the configured Razorpay plans. If the provider price cannot be verified, Checkout stays unavailable rather than displaying an invented amount."
    >
      <BillingCheckoutPanel />
      <h2>Billing principles</h2>
      <p>
        A browser success screen never grants access. Verified subscription and
        webhook state is authoritative. Trial timing, first charge, amount,
        cycle, cancellation option, and fair-use limits are displayed before
        authorization.
      </p>
      <h2>100% promotion behavior</h2>
      <p>
        The documented promotional workflow creates a time-limited promotional
        entitlement and no payment mandate. When it ends, paid renewal requires
        a separate explicit action and authorization.
      </p>
    </ContentPage>
  );
}
