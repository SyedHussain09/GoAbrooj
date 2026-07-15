# Payments and entitlements

Last reviewed: 2026-07-14  
Current state: test-default Razorpay Subscriptions integration; live operation remains externally gated

The repository fetches provider plan prices server-side, creates idempotent Razorpay subscriptions, opens hosted Checkout only after an exact terms review, verifies Checkout responses, processes signed raw-body webhooks through a deduplicated inbox, derives entitlements transactionally, reconciles individual status, and schedules cycle-end cancellation. No card data is requested or stored by GoAbrooj.

`RAZORPAY_MODE=test` remains the default. Live mode is not production approval; Razorpay account/KYC, plan, tax, legal, operational, and launch review still apply.

## Configuration

The complete billing configuration is required or all billing endpoints fail closed:

- `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
- Optional `RAZORPAY_PREVIOUS_WEBHOOK_SECRET` only during a documented secret-rotation retry window.
- `RAZORPAY_WEEKLY_PLAN_ID`, `RAZORPAY_MONTHLY_PLAN_ID`, and their explicit `*_TOTAL_COUNT` values.
- `RAZORPAY_API_TIMEOUT_MS`, `TRIAL_DURATION_DAYS`, and `TRIAL_REQUIRES_MANDATE`.
- Complete Supabase project URL, publishable key, and server-only secret key.

Key mode must match `RAZORPAY_MODE`. Provider plan ID, period, and currency must match product policy. Amount and name are fetched from Razorpay and snapshot in PostgreSQL; an unavailable or mismatched amount is never invented.

## Subscription flow

1. Authenticated server maps a public weekly/monthly choice to a server-held Razorpay plan ID.
2. It refetches and validates the real provider plan. A transactionally unique application key prevents duplicate creation because Razorpay does not document its payout idempotency header as a generic Subscriptions header.
3. Server creates a bounded subscription with quantity one and an internal billing reference in provider notes. A configured trial uses a future `start_at` and therefore requires mandate authorization.
4. The UI shows provider mode, recurring amount, maximum cycles, scheduled start, exact first-charge time when returned, usage disclosure, and cycle-end cancellation before Checkout opens.
5. Razorpay hosts authorization. Checkout returns payment ID, subscription ID, and signature; GoAbrooj computes `HMAC-SHA256(razorpay_payment_id + "|" + server_subscription_id, key_secret)` and timing-safe compares it.
6. Checkout authenticity does not grant access. Entitlement changes only from verified webhook or freshly reconciled provider state.

When `TRIAL_REQUIRES_MANDATE=false`, the API reports zero trial days and does not claim a trial.

Official references: [create subscription](https://razorpay.com/docs/api/payments/subscriptions/create-subscription/), [integration/payment verification](https://razorpay.com/docs/payments/subscriptions/integration-guide/), and [subscription states](https://razorpay.com/docs/payments/subscriptions/states/).

## Webhook contract

- Verify HMAC-SHA256 over the **exact raw request bytes** using the webhook secret and `X-Razorpay-Signature`; never parse first: [validation](https://razorpay.com/docs/webhooks/validate-test/).
- Store and uniquely deduplicate `x-razorpay-event-id`. Delivery is at least once and order is not guaranteed.
- Accept the previous secret only during an intentional rotation retry window.
- Ignore older provider event timestamps, record plan mismatches/orphans, and reconcile provider state after ambiguity.

Configure this endpoint in the [Razorpay Dashboard](https://dashboard.razorpay.com/):

`https://<production-domain>/api/billing/webhooks/razorpay`

Required events are `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.paused`, `subscription.resumed`, `subscription.cancelled`, `subscription.completed`, and `subscription.updated`.

The inbox stores only normalized subscription fields and payment ID/status/amount/currency/captured state. Email, contact, token, bank, card, and raw payment payload fields are discarded after signature verification.

## Application endpoints

- `GET /api/billing/plans`: provider-verified public price and terms; cacheable for five minutes.
- `GET|POST /api/billing/subscriptions`: owner status list and authenticated idempotent creation.
- `POST /api/billing/checkout/verify`: mandatory server HMAC verification; does not grant access.
- `GET /api/billing/subscriptions/{id}`: owner-authorized provider reconciliation.
- `POST /api/billing/subscriptions/{id}/cancel`: owner-authorized cycle-end cancellation.
- `POST /api/billing/webhooks/razorpay`: raw-body signed provider ingress.

`subscription-reconciliation-scheduled` refreshes stale open subscriptions in bounded batches. It remains off until `BILLING_RECONCILIATION_ENABLED=true` is set after plan, mode, migration, and alerting verification.

Mutation routes require same-origin browser requests except the provider webhook. Private responses use no-store caching.

## Entitlement policy

Provider `created` maps to authorization-pending; future-start `authenticated` maps to a bounded trial; `active` requires a future current-period end; `pending`/`halted` fail closed as past-due; `paused` has no access; scheduled cancellation remains accessible only to the verified period end; terminal states close the subscription. Missing period boundaries fail closed.

`HUSSAINAROOJ` remains disabled by default. Its evaluator creates a time-bound promotional decision without a mandate, but transactional redemption persistence is not yet implemented.

## Remaining production gates

Razorpay account/KYC/live-mode approval, actual dashboard plans and webhook, end-to-end test-mode authorization, tax/legal/refund/invoice review, scheduled reconciliation enablement, disputes/chargebacks, support ownership, monitoring/alerts, privacy/retention, backup restoration, and production incident drills must pass. Refunds, tax invoices, upgrades/downgrades, immediate cancellation, and grace periods are not implemented. Secrets remain server-only and must be rotated if exposed.
