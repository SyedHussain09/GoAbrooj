# Deployment

Last reviewed: 2026-07-15  
Target: Next.js 16 on Netlify, Supabase hosted Postgres/Auth/Storage

Use the owner-facing [production security activation sequence](PRODUCTION_SECURITY_ACTIVATION.md)
for the exact Supabase, Netlify, Razorpay, monitoring, credential-rotation, and
approval steps.

The hosted Supabase database and public Auth/Data API configuration are connected for prelaunch verification. No production Netlify deployment is connected. Deployment still requires owner-controlled scoped secrets, DNS, billing, alert destinations, and named approvers; credentials must be entered directly in approved secret stores and never pasted into source or chat.

## Environment sequence

Use separate Supabase and Netlify projects for preview/staging and production. Production data must never be cloned into preview. Supabase migrations are applied by one serialized CI job before application deployment, using backward-compatible expand/migrate/contract changes. The application must remain compatible with the previous schema during rollout.

1. Create the Supabase project in the approved data region; enable organization and account MFA.
2. Configure exact Auth site/callback URLs, custom SMTP, email confirmation, rate limits, CAPTCHA where required, network restrictions, backups/PITR, and security alerts. Magic-link and recovery redirects must allow `/auth/callback`; enable Google in Supabase and its provider console before setting `GOOGLE_OAUTH_ENABLED=true`.
3. Set publishable values and server secrets from `.env.example` in scoped Netlify environment variables. Never expose `SUPABASE_SECRET_KEY`, payment secrets, provider keys, database URLs, or `INTERNAL_JOB_SECRET` as `NEXT_PUBLIC_*` values.
4. Run CI, secret scanning, dependency audit, production build, migration lint/reset/pgTAP tests, browser tests, and a migration dry run.
5. Apply migrations from the protected production workflow. Confirm Security and Performance Advisor findings are resolved or explicitly accepted.
6. Deploy the Netlify application using `netlify.toml`; perform health, auth, RLS, headers, source-job-disabled, payment-disabled, and private-cache smoke checks.
7. Enable scheduled ingestion only after a source is human-approved for `approved_fetch`, the new schema is live, storage retention is configured, and alerting is verified.
8. Enable payments, uploads, or AI independently only after their specific launch gates pass.

The Netlify production context runs `pnpm build:netlify`. With
`APP_ENV=preview`, that command permits only an HTTPS `netlify.app` origin and
rejects live Razorpay configuration. With `APP_ENV=production`, it delegates to
the full production gate and fails closed unless the production origin, live
Razorpay separation, reconciliation, monitoring, recent secret rotation, and
named approval flags are present. Never set an approval flag until its owner
has linked dated evidence in `docs/LAUNCH_CHECKLIST.md`.

For AI, start from the low-cost values in `.env.example`, enter `GROQ_API_KEY` and `NVIDIA_API_KEY` directly in the environment secret store, and keep every key server-only. Enable Groq text and RAG only in a non-production environment first; optional NVIDIA text routing remains off unless separately priced and approved. OpenRouter and Gemini are not supported. Run `pnpm integrations:verify:ai`, task evaluations, red-team/privacy review, and rollback testing before production. See [AI runbook](AI_RUNBOOK.md).

For a local connection, copy `.env.example` to the git-ignored
`apps/web/.env.local`, enter values directly on the machine, and run
`pnpm integrations:verify`. The verifier checks Auth reachability, the migrated
REST schema, all required private Storage buckets, and both Razorpay plan IDs.
It reports only status and never prints credentials or response bodies. Live-mode
Razorpay verification is read-only but additionally requires `--allow-live` to
prevent an accidental mode mix-up.

## Required production variables

The authoritative inventory is `.env.example`. At minimum, private features require the app URL, Supabase URL/publishable key, and server-only secret key. The source worker additionally requires a high-entropy `INTERNAL_JOB_SECRET`. Flags remain false unless the corresponding integration is fully approved.

Netlify environment scopes must prevent preview builds from receiving production payment, database, AI, SMTP, or ingestion credentials. Rotate any credential after suspected exposure and review audit logs for use during the exposure window.

Set production secrets in the Netlify UI with production-only deploy context and
the minimum required runtime scope. Do not place their values in `netlify.toml`.
Keep preview credentials in a separate Supabase/Razorpay environment. The
production gate prints only missing variable names and reasons, never values.

## Release gates

A production release is blocked by any failed CI check, unresolved high/critical dependency issue, secret finding, untested migration, absent backup/restore evidence, legal text still marked for review, unpublished country pack advertised as supported, or feature flag enabled without its provider/policy review. A successful build is necessary but not sufficient approval.

## Health and rollback

`/api/health` is a 200 liveness response and does not return provider values or bodies. A readiness request with `?ready=1` performs a bounded, no-store public Data API query against `countries`; it returns 503 for invalid/unconfigured credentials, network failure, or a rejected query. This proves Data API reachability and the presence of that relation, not RLS correctness, authenticated writes, backups, payment delivery, upload completion, or source freshness; deployment smoke tests cover those separately.

Rollback application code to the previous immutable Netlify deploy. Do not automatically reverse a production database migration. Prefer forward fixes; a reviewed down migration is allowed only when data-loss analysis, backup verification, and incident approval are recorded. Disable affected feature flags and scheduled functions while stabilizing.

The initial HSTS policy intentionally omits `includeSubDomains` and `preload`.
Add them only after the apex domain, `www`, and every intended subdomain serve
valid HTTPS continuously; preload is difficult to reverse.

## Current blocker

This workspace has a verified hosted Supabase schema and public project configuration, but no configured Netlify site, authenticated deployment session, deployment-scoped server secret, verified Auth callback/SMTP delivery, DNS control session, or production approver. Therefore the database foundation and deployment-ready application can be verified, but an actual production release cannot yet be truthfully performed.
