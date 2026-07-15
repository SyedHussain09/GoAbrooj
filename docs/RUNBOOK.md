# Operations runbook

Last reviewed: 2026-07-15  
Current environment: repository/prelaunch; no production deployment is evidenced here

## Local verification

Use Node 24 and pnpm 11.

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm security:boundaries
```

Optional tools must be reported honestly:

```bash
pnpm db:lint
pnpm db:test
pnpm security:secrets
pnpm integrations:verify:supabase
pnpm integrations:test:auth-storage
pnpm integrations:verify:ai
```

Local database tests require Docker and a running local Supabase stack. Remote lint and the read-only `supabase/verification/remote-foundation.sql` check may use a scoped, percent-encoded database URI supplied by an approved secret store. Secret scanning requires Gitleaks. Never put a real value in `.env.example`, a command transcript, or logs.

## Configuration and safe defaults

Supabase, Google OAuth, AI, Groq, NVIDIA embeddings, Razorpay live mode, source refresh, uploads, observability, Turnstile, and email all require explicit environment configuration. Google OAuth, AI/source/uploads/observability, and promotion default off; Razorpay defaults to test. OpenRouter and Gemini are not part of the runtime or environment schema.

Use scoped Netlify/provider environment variables. Only `NEXT_PUBLIC_*` values may reach the browser. Rotate any value previously disclosed outside the approved secret store.

The minimal AI path is Groq `openai/gpt-oss-20b` for text plus NVIDIA `nvidia/llama-nemotron-embed-1b-v2` for embeddings. Follow [AI runbook](AI_RUNBOOK.md); the live verifier makes only one bounded request per provider and never prints keys or model output.

## Database release

1. Review migration, grants, RLS, functions, bucket policies, and data backfill/rollback.
2. Apply to a disposable/local environment and run lint plus pgTAP cross-user tests.
3. Regenerate database types. Note that the checked-in generated type file remains a placeholder until the remote generator succeeds or a local Docker stack is available.
4. Back up and verify restore procedure before production migration.
5. Apply through the approved Supabase deployment workflow; inspect errors and policies; never edit production schema ad hoc.

## Web/Netlify release

1. Run `pnpm check` with the frozen lockfile.
2. Verify production environment names without printing values.
3. Build a preview and test public/auth/app/noindex/degraded behavior, headers, CSP, health, and mobile/keyboard flows.
4. Obtain product/security/privacy/country approvals and deploy through the controlled Netlify path.
5. Smoke test `/api/health` and critical journeys. `?ready=1` performs a timed public `countries` Data API probe and returns 503 when Supabase is absent or unreachable. It does not prove authenticated RLS, storage upload completion, payment, ingestion, or backup readiness.
6. Monitor errors, latency, source/payment state, and user reports; roll back if a release criterion fails.

## Auth and private upload smoke tests

Verify password sign-up/confirmation, password sign-in, magic link, recovery link, password update, and global sign-out using non-production test identities. If Google is approved, configure the exact Supabase callback in Google and the exact application callback allowlist in Supabase before enabling its flag; a code deploy cannot perform those provider-console steps.

With `UPLOADS_ENABLED=true`, upload one allowed file at the boundary and reject a mismatched extension, unsupported MIME, cross-user path, empty file, and file above 10 MiB. The signed capability is fixed at two hours by Supabase; the application reserves a canonical owner path and limits reservations to ten per user per rolling hour. Successful upload means private quarantine only. Scanning, promotion, extraction, retention, and signed download remain separate launch gates.

## Source refresh

The schedule is 02:17 UTC daily, but the function exits `disabled` unless `SOURCE_REFRESH_ENABLED=true`. It selects only due `approved` + `approved_fetch` sources, enqueues at most the configured batch (hard-capped at 10), and invokes the protected background worker.

The worker claims a 30-900 second lease, allows at most ten attempts, validates internal secret/job UUID, requires registered exact hosts, rejects private/reserved DNS, caps redirects at three, timeout at 25 seconds, bytes at 5 MB, and allowed content types. It stores hash/metadata only. Failed jobs are retried after at least one minute by future coordination; there is no automated quarantine/dead-letter operator UI yet.

If a source is compromised or disputed, disable refresh, change its lifecycle status, suspend affected facts/pages, inspect redirect/hash/terms history, and require human reapproval.

## Rollback priorities

- Web regression: restore previous known-good Netlify deploy.
- AI/provider: disable AI/provider and keep deterministic mode.
- Source issue: block source or suspend country pack; do not delete audit evidence.
- Payment issue: pause new checkout; reconcile provider/database; do not revoke verified existing access blindly.
- Database issue: stop writes, engage database owner, restore only from verified backup and reconcile later events.

Production ownership, dashboards, alert routes, backup schedule, restore evidence, domain/DNS, live payment, and support contacts remain launch gates.
