import { describe, expect, it, vi } from "vitest";

import { normalizeRazorpayWebhook, RazorpayClient } from "./razorpay";
import { deriveEntitlement, entitlementAllowsAccess } from "./state";

const subscription = {
  id: "sub_fixture123",
  plan_id: "plan_fixture123",
  status: "authenticated",
  current_start: null,
  current_end: null,
  ended_at: null,
  charge_at: 1_784_160_000,
  start_at: 1_784_160_000,
  end_at: 1_815_696_000,
  total_count: 12,
  paid_count: 0,
  remaining_count: 12,
  quantity: 1,
  has_scheduled_changes: false,
  change_scheduled_at: null,
  created_at: 1_783_900_000,
  notes: { goabrooj_billing_reference: "billing-ref" },
};

describe("Razorpay REST adapter", () => {
  it("fetches and validates the provider plan price", async () => {
    const fetchImpl = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        expect(init?.headers).toMatchObject({
          authorization: expect.stringMatching(/^Basic /),
        });
        expect(
          String((init?.headers as Record<string, string>).authorization),
        ).not.toContain("fixture-secret");
        return Response.json({
          id: "plan_fixture123",
          period: "monthly",
          interval: 1,
          item: {
            id: "item_fixture",
            name: "GoAbrooj monthly",
            description: "Fixture",
            amount: 49_900,
            currency: "INR",
          },
        });
      },
    );
    const client = new RazorpayClient("key_test_fixture", "fixture-secret", {
      fetchImpl: fetchImpl as typeof fetch,
    });
    await expect(client.getPlan("plan_fixture123")).resolves.toMatchObject({
      period: "monthly",
      item: { amount: 49_900, currency: "INR" },
    });
  });

  it("creates a subscription with a provider plan and future start", async () => {
    const fetchImpl = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        expect(body).toMatchObject({
          plan_id: "plan_fixture123",
          total_count: 12,
          quantity: 1,
          customer_notify: true,
          start_at: 1_784_160_000,
        });
        expect(body).not.toHaveProperty("card");
        return Response.json(subscription);
      },
    );
    const client = new RazorpayClient("key_test_fixture", "fixture-secret", {
      fetchImpl: fetchImpl as typeof fetch,
    });
    await expect(
      client.createSubscription({
        planId: "plan_fixture123",
        totalCount: 12,
        billingReference: "billing-ref",
        startAt: 1_784_160_000,
      }),
    ).resolves.toMatchObject({ id: "sub_fixture123", status: "authenticated" });
  });

  it("marks an ambiguous provider failure as outcome unknown", async () => {
    const client = new RazorpayClient("key_test_fixture", "fixture-secret", {
      fetchImpl: vi.fn(async () => {
        throw new Error("network unavailable");
      }) as typeof fetch,
    });
    await expect(
      client.createSubscription({
        planId: "plan_fixture123",
        totalCount: 12,
        billingReference: "billing-ref",
      }),
    ).rejects.toMatchObject({
      code: "provider_network_error",
      outcomeUnknown: true,
    });
  });
});

describe("Razorpay webhook normalization", () => {
  it("keeps only subscription and non-card payment fields", () => {
    const normalized = normalizeRazorpayWebhook(
      {
        event: "subscription.authenticated",
        created_at: 1_783_900_100,
        payload: {
          subscription: { entity: subscription },
          payment: {
            entity: {
              id: "pay_fixture",
              status: "captured",
              amount: 100,
              currency: "INR",
              captured: true,
              email: "must-not-be-retained@example.invalid",
              card: { last4: "1111" },
            },
          },
        },
      },
      "event_fixture_123",
    );
    expect(normalized.payment).toEqual({
      id: "pay_fixture",
      status: "captured",
      amount: 100,
      currency: "INR",
      captured: true,
    });
    expect(JSON.stringify(normalized)).not.toContain("must-not-be-retained");
    expect(JSON.stringify(normalized)).not.toContain("last4");
  });
});

describe("subscription entitlement derivation", () => {
  it("grants a bounded trial only after authenticated future start", () => {
    const now = new Date("2026-07-14T00:00:00Z");
    const result = deriveEntitlement(
      {
        status: "authenticated",
        startAt: Math.floor(now.getTime() / 1000) + 3 * 86_400,
        currentStart: null,
        currentEnd: null,
        endAt: null,
        hasScheduledChanges: false,
        changeScheduledAt: null,
        paidCount: 0,
      },
      now,
    );
    expect(result).toMatchObject({ state: "trialing", access: true });
    expect(entitlementAllowsAccess(result.state, result.validUntil, now)).toBe(
      true,
    );
  });

  it("fails closed for active status without a current period end", () => {
    expect(
      deriveEntitlement(
        {
          status: "active",
          startAt: null,
          currentStart: null,
          currentEnd: null,
          endAt: null,
          hasScheduledChanges: false,
          changeScheduledAt: null,
          paidCount: 1,
        },
        new Date("2026-07-14T00:00:00Z"),
      ),
    ).toMatchObject({ state: "authorization_pending", access: false });
  });
});
