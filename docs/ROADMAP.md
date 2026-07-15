# Delivery roadmap

Last updated: 2026-07-15

The repository began empty. Work is intentionally gated so that no UI can imply unsupported country coverage or configured integrations.

## Phase 0 - secure bootstrap and architecture

Status: hosted database and remote lint complete; Docker-backed pgTAP and CI evidence pending.

- [x] Inspect repository and Git state.
- [x] Read the full master specification.
- [x] Verify current official guidance for Next.js, Netlify, Supabase, Razorpay, AI providers, and launch sources.
- [x] Initialize Git and add secret-safe environment, ignore, Gitleaks, and pre-commit policy.
- [x] Record architecture decisions, threat model, source policy, deployment path, and durable agent rules.
- [x] Scaffold the pinned Next.js/pnpm workspace and owned design system.
- [x] Add environment validation, log redaction, client/server import guard, CI, Netlify baseline, Supabase migration framework, landing page, and baseline tests.
- [x] Pass local format, lint, typecheck, unit, build, accessibility smoke, dependency audit, and redacted secret checks.
- [x] Apply the reviewed migration chain to hosted Supabase and verify RLS, private buckets, reference rows, Auth settings, Data API access, and remote database lint.
- [ ] Execute Supabase reset/lint/pgTAP and full-history Gitleaks in CI.

## Phase 1 - product foundation

Status: hosted schema, disposable password-auth/private-Storage flow, and public/auth UI browser behavior verified; custom email delivery and real inbox callback evidence pending.

- Supabase SSR auth, verified server-side route protection, profile and consent flows.
- Age-neutral onboarding with no birth date or adult-age attestation.
- Adaptive goal onboarding, Skill Passport, career/mobility goals, constraints, and destination preferences.
- Deny-by-default RLS, private bucket policies, cross-user pgTAP coverage, admin role foundation.
- Responsive dashboard and methodology/trust/source-policy pages.

## Phase 2 - India to UAE trusted vertical slice

Status: queued.

- Reviewed country/jurisdiction/source registry with license and link-only modes.
- Bounded, SSRF-safe, versioned ingestion to draft state.
- Initial occupation/skill taxonomy and explainable weighted recommendation baseline.
- Jurisdiction-aware evidence cards, freshness, conflicts, and honest no-answer path.
- No high-risk fact is published without reviewer approval.

## Phase 3 - grounded AI and RAG

Status: secure runtime, hosted schema, private provider configuration, live provider probes, and low-risk coach UI implemented; published evidence, indexing, and production evaluation pending.

- [x] Add allowlisted Groq text and NVIDIA embedding adapters with bounded requests, retries, schema validation, redacted failures, and contract tests.
- [x] Add atomic global/per-user daily budgets, output-token ceilings, usage telemetry, and service-only 2,048-dimension hybrid retrieval.
- [x] Add an authenticated, consent-gated, exact-jurisdiction answer endpoint whose final claims and citations are assembled from reviewed retrieved facts rather than free-form model text.
- [x] Verify both providers using credentials entered directly in the private environment store without logging keys or model output.
- [x] Expose an authenticated, consent-gated, structured low-risk Career Coach that refuses mobility-law, licensing, tax, fee, and official-eligibility topics.
- [ ] Publish reviewed India/UAE facts, run the embedding worker, complete task evaluation/red-team/privacy gates, and expose the grounded country-specific answer experience in UI.

## Phase 4 - payments and monetization

Status: implemented test-default vertical slice; weekly/monthly plan lookup and disposable provider-subscription creation verified, with payment authorization and webhook delivery pending.

- Provider-backed weekly/monthly plans, explicit terms, and hosted Checkout.
- Raw-body HMAC webhooks, event dedupe, RLS billing records, and entitlements.
- Owner reconciliation, cycle-end cancellation, and scheduled reconciliation.
- Verified a disposable test subscription can be created from the signed-in browser, returned terms can be rendered, and the unactivated provider record can be removed without a charge.
- Remaining: payment authorization and webhook delivery, transactional promotion, refund/tax/invoice policy, monitoring, and live approval.

## Phase 5 - smart roadmap and progress

Status: implemented and hosted vertical slice; authenticated production-browser journey passed, with production deployment evidence pending.

- [x] Generate deterministic profile-personalized roadmaps from the active goal, Skill Passport, constraints, and exact jurisdiction.
- [x] Calculate dependency-aware earliest/latest windows, parallel work, external waits, and infeasible-target warnings without asking an AI model to invent facts.
- [x] Persist immutable versions and ordered DAG steps atomically with deny-by-default owner RLS.
- [x] Save per-step status and private notes through authenticated same-origin routes.
- [x] Add a responsive timeline, evidence labels, progress ring, checklists, dependencies, and explicit official-verification boundaries.
- [ ] Publish reviewed country packs before any mobility step can be marked verified.
- [x] Apply and remotely lint the hosted migration; verify private tables plus disposable-user persistence, progress, immutable versioning, and cross-user RLS with automatic cleanup.
- [x] Complete responsive desktop/mobile public and authentication browser QA with WCAG 2.1 AA checks.
- [x] Complete a disposable signed-in production-browser journey across onboarding, roadmap creation and progress, Career Desk, saved preferences, and provider-backed test pricing.
- [ ] Complete authenticated roadmap screenshot/interaction QA with published evidence and production deployment.

## Phases 6-9

Queued in order: private deterministic PDF; transactional `HUSSAINAROOJ`; advanced source operations and embedding worker; reproducible offline ML evaluation; premium tools; individually gated country packs; SEO, performance, operational readiness, and production Netlify deployment.

## External launch gates

These cannot be truthfully completed from source code alone:

- Provider accounts and replacement secrets must be configured directly in scoped Netlify/Supabase/Razorpay consoles.
- Production Supabase, domain DNS, email deliverability, payment live-mode, counsel review, source permissions, human country-pack review, backup restore, and incident drills require named human owners.
- A country is not advertised as supported until its publication gate passes.
