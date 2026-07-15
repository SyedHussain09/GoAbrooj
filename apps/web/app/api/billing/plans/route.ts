import { NextResponse } from "next/server";

import {
  assertProviderPlan,
  createRazorpayClient,
  getBillingConfiguration,
} from "@/lib/payments/server";

export async function GET() {
  const result = getBillingConfiguration();
  if (!result.configured) {
    return NextResponse.json(
      { status: "unavailable", message: "Billing is not configured." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
  const { configuration } = result;
  const razorpay = createRazorpayClient(configuration);
  try {
    const [weekly, monthly] = await Promise.all([
      razorpay.getPlan(configuration.plans.weekly.providerPlanId),
      razorpay.getPlan(configuration.plans.monthly.providerPlanId),
    ]);
    assertProviderPlan("weekly", weekly, configuration);
    assertProviderPlan("monthly", monthly, configuration);
    const plans = [
      { key: "weekly" as const, plan: weekly },
      { key: "monthly" as const, plan: monthly },
    ].map(({ key, plan }) => ({
      key,
      name: plan.item.name,
      description: plan.item.description,
      amountSubunits: plan.item.amount,
      currency: plan.item.currency,
      displayPrice: new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: plan.item.currency,
      }).format(plan.item.amount / 100),
      period: plan.period,
      interval: plan.interval,
      totalCount: configuration.plans[key].totalCount,
      trialDays: configuration.trialRequiresMandate
        ? configuration.trialDurationDays
        : 0,
      firstChargeRule:
        configuration.trialRequiresMandate &&
        configuration.trialDurationDays > 0
          ? "The mandate is authorized now; the first scheduled plan charge is at the future subscription start."
          : "The plan starts after mandate authorization and Razorpay activation.",
      cancellation: "cycle_end",
    }));
    return NextResponse.json(
      { status: "available", mode: configuration.mode, plans },
      {
        headers: {
          "cache-control": "public, s-maxage=300, stale-while-revalidate=60",
          "x-content-type-options": "nosniff",
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        status: "unavailable",
        message: "Current billing plans could not be verified.",
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
