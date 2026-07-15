import { Buffer } from "node:buffer";

import {
  RAZORPAY_SUBSCRIPTION_STATUSES,
  type RazorpaySubscriptionStatus,
} from "./state";

const RAZORPAY_API_BASE_URL = "https://api.razorpay.com/v1";
const SUBSCRIPTION_EVENTS = new Set([
  "subscription.authenticated",
  "subscription.activated",
  "subscription.charged",
  "subscription.completed",
  "subscription.updated",
  "subscription.pending",
  "subscription.halted",
  "subscription.cancelled",
  "subscription.paused",
  "subscription.resumed",
]);

type JsonRecord = Record<string, unknown>;

export interface RazorpayPlan {
  id: string;
  period: string;
  interval: number;
  item: {
    id: string;
    name: string;
    description: string | null;
    amount: number;
    currency: string;
  };
}

export interface RazorpaySubscription {
  id: string;
  planId: string;
  status: RazorpaySubscriptionStatus;
  currentStart: number | null;
  currentEnd: number | null;
  endedAt: number | null;
  chargeAt: number | null;
  startAt: number | null;
  endAt: number | null;
  totalCount: number;
  paidCount: number;
  remainingCount: number | null;
  quantity: number;
  hasScheduledChanges: boolean;
  changeScheduledAt: number | null;
  createdAt: number;
  billingReference: string | null;
}

export interface CreateRazorpaySubscriptionInput {
  planId: string;
  totalCount: number;
  billingReference: string;
  startAt?: number;
}

export interface RazorpayNormalizedWebhook {
  eventId: string;
  eventType: string;
  eventCreatedAt: number;
  subscription: RazorpaySubscription;
  payment: {
    id: string;
    status: string;
    amount: number;
    currency: string;
    captured: boolean;
  } | null;
}

export class RazorpayApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly outcomeUnknown: boolean,
  ) {
    super(message);
    this.name = "RazorpayApiError";
  }
}

function record(value: unknown, label: string): JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RazorpayApiError(
      `Razorpay returned an invalid ${label}.`,
      502,
      "invalid_provider_response",
      true,
    );
  }
  return value as JsonRecord;
}

function string(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new RazorpayApiError(
      `Razorpay response is missing ${label}.`,
      502,
      "invalid_provider_response",
      true,
    );
  }
  return value;
}

function integer(value: unknown, label: string, minimum = 0): number {
  if (!Number.isInteger(value) || (value as number) < minimum) {
    throw new RazorpayApiError(
      `Razorpay response has invalid ${label}.`,
      502,
      "invalid_provider_response",
      true,
    );
  }
  return value as number;
}

function nullableInteger(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  return integer(value, label);
}

function parseSubscriptionStatus(value: unknown): RazorpaySubscriptionStatus {
  if (
    typeof value !== "string" ||
    !RAZORPAY_SUBSCRIPTION_STATUSES.includes(
      value as RazorpaySubscriptionStatus,
    )
  ) {
    throw new RazorpayApiError(
      "Razorpay returned an unsupported subscription status.",
      502,
      "unsupported_provider_status",
      true,
    );
  }
  return value as RazorpaySubscriptionStatus;
}

export function parseRazorpayPlan(value: unknown): RazorpayPlan {
  const plan = record(value, "plan");
  const item = record(plan.item, "plan item");
  const currency = string(item.currency, "plan currency").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new RazorpayApiError(
      "Razorpay returned an invalid plan currency.",
      502,
      "invalid_provider_response",
      true,
    );
  }
  return {
    id: string(plan.id, "plan id"),
    period: string(plan.period, "plan period"),
    interval: integer(plan.interval, "plan interval", 1),
    item: {
      id: string(item.id, "plan item id"),
      name: string(item.name, "plan item name"),
      description:
        typeof item.description === "string" ? item.description : null,
      amount: integer(item.amount, "plan amount", 1),
      currency,
    },
  };
}

export function parseRazorpaySubscription(
  value: unknown,
): RazorpaySubscription {
  const entity = record(value, "subscription");
  const notes =
    entity.notes &&
    typeof entity.notes === "object" &&
    !Array.isArray(entity.notes)
      ? (entity.notes as JsonRecord)
      : {};
  return {
    id: string(entity.id, "subscription id"),
    planId: string(entity.plan_id, "subscription plan id"),
    status: parseSubscriptionStatus(entity.status),
    currentStart: nullableInteger(entity.current_start, "current_start"),
    currentEnd: nullableInteger(entity.current_end, "current_end"),
    endedAt: nullableInteger(entity.ended_at, "ended_at"),
    chargeAt: nullableInteger(entity.charge_at, "charge_at"),
    startAt: nullableInteger(entity.start_at, "start_at"),
    endAt: nullableInteger(entity.end_at, "end_at"),
    totalCount: integer(entity.total_count, "total_count", 1),
    paidCount: integer(entity.paid_count, "paid_count"),
    remainingCount: nullableInteger(entity.remaining_count, "remaining_count"),
    quantity: integer(entity.quantity, "quantity", 1),
    hasScheduledChanges: entity.has_scheduled_changes === true,
    changeScheduledAt: nullableInteger(
      entity.change_scheduled_at,
      "change_scheduled_at",
    ),
    createdAt: integer(entity.created_at, "created_at", 1),
    billingReference:
      typeof notes.goabrooj_billing_reference === "string"
        ? notes.goabrooj_billing_reference
        : null,
  };
}

export function normalizeRazorpayWebhook(
  value: unknown,
  eventId: string,
): RazorpayNormalizedWebhook {
  if (!/^[A-Za-z0-9_-]{6,200}$/.test(eventId)) {
    throw new RazorpayApiError(
      "Razorpay event id is invalid.",
      400,
      "invalid_event_id",
      false,
    );
  }
  const event = record(value, "webhook event");
  const eventType = string(event.event, "event type");
  if (!SUBSCRIPTION_EVENTS.has(eventType)) {
    throw new RazorpayApiError(
      "Razorpay event type is not supported by this endpoint.",
      400,
      "unsupported_event_type",
      false,
    );
  }
  const payload = record(event.payload, "event payload");
  const subscriptionEnvelope = record(
    payload.subscription,
    "subscription envelope",
  );
  const subscription = parseRazorpaySubscription(subscriptionEnvelope.entity);
  let payment: RazorpayNormalizedWebhook["payment"] = null;
  if (payload.payment !== undefined) {
    const paymentEnvelope = record(payload.payment, "payment envelope");
    const paymentEntity = record(paymentEnvelope.entity, "payment entity");
    payment = {
      id: string(paymentEntity.id, "payment id"),
      status: string(paymentEntity.status, "payment status"),
      amount: integer(paymentEntity.amount, "payment amount"),
      currency: string(
        paymentEntity.currency,
        "payment currency",
      ).toUpperCase(),
      captured: paymentEntity.captured === true || paymentEntity.captured === 1,
    };
  }
  return {
    eventId,
    eventType,
    eventCreatedAt: integer(event.created_at, "event created_at", 1),
    subscription,
    payment,
  };
}

export class RazorpayClient {
  private readonly authorization: string;

  constructor(
    keyId: string,
    keySecret: string,
    private readonly options: {
      fetchImpl?: typeof fetch;
      timeoutMs?: number;
    } = {},
  ) {
    if (!keyId || !keySecret) {
      throw new Error("Razorpay credentials are required.");
    }
    this.authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
  }

  private async request(
    path: string,
    init: RequestInit = {},
  ): Promise<unknown> {
    const fetchImpl = this.options.fetchImpl ?? fetch;
    const timeoutMs = Math.min(
      Math.max(this.options.timeoutMs ?? 10_000, 1_000),
      25_000,
    );
    let response: Response;
    try {
      response = await fetchImpl(`${RAZORPAY_API_BASE_URL}${path}`, {
        ...init,
        headers: {
          accept: "application/json",
          authorization: this.authorization,
          ...(init.body ? { "content-type": "application/json" } : {}),
          ...init.headers,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new RazorpayApiError(
        "Razorpay could not be reached safely.",
        0,
        "provider_network_error",
        init.method === "POST",
      );
    }

    const payload = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      const error =
        payload && typeof payload === "object"
          ? (payload as JsonRecord).error
          : null;
      const errorRecord =
        error && typeof error === "object" ? (error as JsonRecord) : {};
      const code =
        typeof errorRecord.code === "string"
          ? errorRecord.code
          : "provider_request_failed";
      const description =
        typeof errorRecord.description === "string"
          ? errorRecord.description.slice(0, 240)
          : "Razorpay rejected the request.";
      throw new RazorpayApiError(
        description,
        response.status,
        code,
        init.method === "POST" &&
          (response.status === 408 ||
            response.status === 429 ||
            response.status >= 500),
      );
    }
    return payload;
  }

  async getPlan(planId: string): Promise<RazorpayPlan> {
    const plan = parseRazorpayPlan(
      await this.request(`/plans/${encodeURIComponent(planId)}`),
    );
    if (plan.id !== planId) {
      throw new RazorpayApiError(
        "Razorpay returned a different plan than requested.",
        502,
        "provider_plan_mismatch",
        true,
      );
    }
    return plan;
  }

  async createSubscription(
    input: CreateRazorpaySubscriptionInput,
  ): Promise<RazorpaySubscription> {
    const body: JsonRecord = {
      plan_id: input.planId,
      total_count: input.totalCount,
      quantity: 1,
      customer_notify: true,
      notes: { goabrooj_billing_reference: input.billingReference },
    };
    if (input.startAt !== undefined) body.start_at = input.startAt;
    const subscription = parseRazorpaySubscription(
      await this.request("/subscriptions", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
    if (
      subscription.planId !== input.planId ||
      subscription.totalCount !== input.totalCount ||
      subscription.quantity !== 1
    ) {
      throw new RazorpayApiError(
        "Razorpay created a subscription with unexpected billing terms.",
        502,
        "provider_subscription_terms_mismatch",
        true,
      );
    }
    return subscription;
  }

  async getSubscription(subscriptionId: string): Promise<RazorpaySubscription> {
    const subscription = parseRazorpaySubscription(
      await this.request(
        `/subscriptions/${encodeURIComponent(subscriptionId)}`,
      ),
    );
    if (subscription.id !== subscriptionId) {
      throw new RazorpayApiError(
        "Razorpay returned a different subscription than requested.",
        502,
        "provider_subscription_mismatch",
        true,
      );
    }
    return subscription;
  }

  async cancelSubscription(
    subscriptionId: string,
    cancelAtCycleEnd: boolean,
  ): Promise<RazorpaySubscription> {
    return parseRazorpaySubscription(
      await this.request(
        `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
        {
          method: "POST",
          body: JSON.stringify({
            cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
          }),
        },
      ),
    );
  }
}
