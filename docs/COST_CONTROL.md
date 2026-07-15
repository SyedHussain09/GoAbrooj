# Cost control

Last reviewed: 2026-07-15

Cost controls protect availability and users from denial-of-wallet incidents. They cannot reduce evidence or safety quality to make an unsupported answer cheaper.

## Current controls

- `BUDGET_MODE` defaults to `free`; AI and source refresh default off.
- AI defaults off. Enabling it requires an explicit USD daily ceiling, provider/model allowlist, task allowlist, global and per-user daily request limits, daily output-token ceiling, input/output bounds, timeout, and zero-to-two retries.
- Source refresh batch is capped at 10; fetch timeout is capped at 25 seconds, response at 5 MB, and redirects at three.
- The AI router supports allowlists, explicit fallback, a three-failure circuit breaker, 30-second cooldown, task/input/output policy, and caller-supplied output-token caps. Text and embedding adapters are implemented.
- `reserve_ai_usage` atomically reserves a conservative maximum before any RAG embedding or text call. `finalize_ai_usage` records actual tokens, estimated text cost, latency, provider/model, and result in private daily aggregates and an append-only event ledger. Browser roles have no access.
- Netlify and Supabase quotas, logs, Storage, egress, build minutes, Razorpay fees, email, observability, and PDF costs are not tracked by application code.

## Required budget hierarchy

Set monthly organization limits and daily limits by environment, provider/model, AI task, user/plan, source ingestion, PDF, email, and Storage/egress. Reserve headroom for authentication, safety, reconciliation, deletion/export, and incident response.

Each paid operation needs an estimated maximum, idempotency key, timeout, concurrency cap, result cache policy, and usage record. Unknown cost should fail closed or require explicit operator approval.

## AI/RAG controls

- Route deterministic tasks without AI; retrieve/filter before generation.
- Cap input chunks, context tokens, output tokens, tool count (zero), retries, and fallbacks. The route currently relies on database reservations for concurrency-safe daily limits; a separate in-flight concurrency limiter remains a production gate.
- Pin evaluated models; a fallback must meet privacy/capability policy and budget.
- Cache only non-personal, version-keyed artifacts where licenses allow; never cross-cache user profiles or stale facts.
- Alert on spend velocity, token anomalies, repeated validation failures, provider 402/429, and per-user abuse.

## Source/PDF/storage controls

Use conditional fetch metadata where lawful, content hashes, due-date schedules, bounded batches, and change-triggered parsing. Deduplicate PDF jobs by owner/input/version, set file limits and retention, expire signed URLs, and delete superseded transient artifacts under policy.

## Required reporting and response

Daily and monthly reports should reconcile provider invoices with internal usage by environment/task/model without prompt content. At 50/75/90/100 percent of an approved budget, notify owners and progressively disable nonessential tasks; exact thresholds require business approval. Emergency switches must preserve deterministic/no-answer behavior and verified billing access.

Durable daily request/token/estimated-text-cost budgets are implemented. Provider invoice reconciliation, NVIDIA embedding price accounting, monthly budgets, alert delivery, and an owner cost dashboard are not yet implemented, so AI remains prelaunch and disabled by default.
