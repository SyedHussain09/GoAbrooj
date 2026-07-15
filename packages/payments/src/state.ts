export const RAZORPAY_SUBSCRIPTION_STATUSES = [
  "created",
  "authenticated",
  "active",
  "pending",
  "halted",
  "cancelled",
  "completed",
  "expired",
  "paused",
  "resumed",
] as const;

export type RazorpaySubscriptionStatus =
  (typeof RAZORPAY_SUBSCRIPTION_STATUSES)[number];

export type DerivedEntitlementState =
  | "authorization_pending"
  | "trialing"
  | "active"
  | "past_due"
  | "paused"
  | "cancel_at_period_end"
  | "cancelled"
  | "expired";

export interface SubscriptionStateSnapshot {
  status: RazorpaySubscriptionStatus;
  startAt: number | null;
  currentStart: number | null;
  currentEnd: number | null;
  endAt: number | null;
  hasScheduledChanges: boolean;
  changeScheduledAt: number | null;
  paidCount: number;
}

export interface DerivedEntitlement {
  state: DerivedEntitlementState;
  validFrom: Date | null;
  validUntil: Date | null;
  closed: boolean;
  access: boolean;
}

function fromUnixSeconds(value: number | null): Date | null {
  return value === null ? null : new Date(value * 1000);
}

export function deriveEntitlement(
  snapshot: SubscriptionStateSnapshot,
  now = new Date(),
): DerivedEntitlement {
  const startAt = fromUnixSeconds(snapshot.startAt);
  const currentStart = fromUnixSeconds(snapshot.currentStart);
  const currentEnd = fromUnixSeconds(snapshot.currentEnd);
  const endAt = fromUnixSeconds(snapshot.endAt);
  const futureStart = Boolean(startAt && startAt.getTime() > now.getTime());

  if (snapshot.status === "authenticated" && futureStart) {
    return {
      state: "trialing",
      validFrom: now,
      validUntil: startAt,
      closed: false,
      access: true,
    };
  }

  if (snapshot.status === "active" || snapshot.status === "resumed") {
    if (!currentEnd || currentEnd.getTime() <= now.getTime()) {
      return {
        state: "authorization_pending",
        validFrom: null,
        validUntil: null,
        closed: false,
        access: false,
      };
    }
    const scheduledCancellation =
      snapshot.hasScheduledChanges &&
      snapshot.changeScheduledAt !== null &&
      snapshot.changeScheduledAt <= currentEnd.getTime() / 1000;
    return {
      state: scheduledCancellation ? "cancel_at_period_end" : "active",
      validFrom: currentStart ?? now,
      validUntil: currentEnd,
      closed: false,
      access: true,
    };
  }

  if (snapshot.status === "pending" || snapshot.status === "halted") {
    return {
      state: "past_due",
      validFrom: null,
      validUntil: currentEnd,
      closed: false,
      access: false,
    };
  }

  if (snapshot.status === "paused") {
    return {
      state: "paused",
      validFrom: null,
      validUntil: currentEnd,
      closed: false,
      access: false,
    };
  }

  if (snapshot.status === "completed") {
    if (
      snapshot.paidCount > 0 &&
      currentEnd &&
      currentEnd.getTime() > now.getTime()
    ) {
      return {
        state: "cancel_at_period_end",
        validFrom: currentStart ?? now,
        validUntil: currentEnd,
        closed: false,
        access: true,
      };
    }
    return {
      state: "expired",
      validFrom: null,
      validUntil: endAt ?? currentEnd,
      closed: true,
      access: false,
    };
  }

  if (snapshot.status === "cancelled") {
    return {
      state: "cancelled",
      validFrom: null,
      validUntil: currentEnd ?? endAt,
      closed: true,
      access: false,
    };
  }

  if (snapshot.status === "expired") {
    return {
      state: "expired",
      validFrom: null,
      validUntil: endAt ?? startAt,
      closed: true,
      access: false,
    };
  }

  return {
    state: "authorization_pending",
    validFrom: null,
    validUntil: null,
    closed: false,
    access: false,
  };
}

export function entitlementAllowsAccess(
  state: DerivedEntitlementState | "promotional",
  validUntil: Date | null,
  now = new Date(),
): boolean {
  return (
    ["trialing", "active", "cancel_at_period_end", "promotional"].includes(
      state,
    ) &&
    validUntil !== null &&
    validUntil.getTime() > now.getTime()
  );
}
