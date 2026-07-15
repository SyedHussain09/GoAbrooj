# Production launch checklist

Last reviewed: 2026-07-14

An item is complete only when its owner links dated evidence. Source code or a checkbox alone is not proof. The current repository has not passed this checklist.

## Product and country truth

- [ ] Product owner approves one narrow age-neutral India/UAE journey and its unsupported questions.
- [ ] India and UAE country manifests pass every mandatory gate and move from `in_validation` to `published` through reviewed database records.
- [ ] All public, sales, support, pricing, PDF, and SEO claims match implemented behavior and country status.
- [ ] No visa, employment, admission, salary, accreditation, “verified job,” or government-affiliation guarantee remains.

## Source and legal

- [ ] Named owners approve every source, jurisdiction, tier, collection mode, license, attribution, effective date, and refresh cadence.
- [ ] Written permissions/feeds are obtained where bulk use is not licensed; link-only and hyperlink restrictions are implemented.
- [ ] Counsel approves privacy, consumer/terms, AI, source IP/database rights, payments/tax/refund, marketing, cross-border transfers, and each launch country.
- [ ] High-risk fact review, conflicts, stale/suspension, corrections, and audit evidence pass representative exercises.

## Security and privacy

- [ ] Production secrets are newly generated, scoped, stored in provider controls, scanned from repo/build/logs, and rotation-tested.
- [ ] RLS/grants/storage/role escalation, session, CSRF/XSS/CSP, SSRF/rebinding, rate limit, dependency, penetration, and abuse tests pass.
- [ ] Data inventory, notices, consent withdrawal, correction, export, deletion, retention, backup propagation, and subprocessor/DPA/transfer records are approved and tested.
- [ ] Reviewer/admin MFA, least privilege, audit writes, access review, security contact, and disclosure SLA are operating.

## Reliability and operations

- [ ] Production Supabase, Netlify, DNS/TLS, email, monitoring, alerts, logs/retention, status/support channels, and on-call owners are configured.
- [ ] Backup and point-in-time recovery are configured and a timed restore/reconciliation drill passes.
- [ ] Load, timeout, retry, idempotency, job lease/recovery, source drift/domain takeover, rollback, and degraded-mode tests pass.
- [ ] Incident tabletop covers credential leak, cross-user access, false official guidance, provider leakage, and payment replay.

## AI, ML, payments, and documents

- [ ] Each enabled AI task/provider/model has commercial rights, DPA/privacy/region/retention approval, allowlist, budgets, evaluation, red team, monitoring, and rollback.
- [ ] Production contains only the approved Groq text and NVIDIA embedding providers; removed providers have no credentials or environment variables.
- [ ] Recommendation baseline and any learned artifact pass approved evidence, safety, subgroup, stability, explanation, and no-answer thresholds; no unmeasured accuracy claim is shown.
- [ ] Razorpay KYC/live mode, plan/currency/tax disclosure, checkout and raw webhook verification, replay/out-of-order handling, reconciliation, cancellation/refund/support, and entitlement tests pass.
- [ ] PDF rendering, visual/accessibility QA, source appendix, private paths/signed URLs, deletion, malicious content, retry/idempotency, and long-content cases pass.

## Experience and release

- [ ] Browser/device/responsive, keyboard, screen-reader, contrast, reduced-motion, localization, E2E, accessibility, and Core Web Vitals checks pass.
- [ ] Robots, noindex, sitemap, canonicals, structured data, link integrity, stale-page suspension, and webmaster verification pass.
- [ ] `pnpm check`, database lint/tests/types, secret scan, production-like smoke tests, migration/rollback, and dependency audit pass from the release commit.
- [ ] Named business, engineering, security, privacy/legal, data/country, support, and operations owners sign the release record.
