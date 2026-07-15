# Known limitations

Last reviewed: 2026-07-15

GoAbrooj is a prelaunch foundation. The following limitations are material and must remain visible in planning and product claims.

## Product

- Private onboarding is limited to India/UAE choices and depends on configured Supabase.
- Recommendations still fail closed while country packs are unpublished. The Smart Roadmap now generates and privately persists a dependency-aware, profile-personalized execution framework with version history, time ranges, checklists, progress, and notes. Until a country pack passes publication review, mobility requirements are visibly marked as framework steps requiring current official verification rather than verified legal guidance.
- No country is published. India and UAE are in validation; all other markets are absent.
- Settings/privacy controls describe intended capabilities that are not all implemented, including complete export, deletion, consent withdrawal, chat/document controls, and retention.

## Data and sources

- Only four seed source candidates exist and all are pending review/link-only.
- The source worker performs bounded fetches and records private snapshots, hashes, basic quality checks, and lineage only for approved-fetch sources. It does not yet parse, embed, extract, review, or publish facts.
- NCS job data is not government-guaranteed; India source permissions remain restricted/unclear for bulk commercial use.
- UAE open-data permissions apply only to explicit open datasets, not ordinary official webpages.
- No reviewer/admin application UI, automated change diff, source dispute flow, or country publication engine exists.
- Checked-in database generated types are a placeholder rather than types generated from the migration.

## AI, RAG, and ML

- AI and RAG remain disabled in the checked-in defaults. Real Groq text and NVIDIA embedding adapters, private usage budgets/telemetry, a 2,048-dimension half-vector store, jurisdiction-gated hybrid retrieval, constrained fact selection, and an authenticated answer endpoint now exist. A local private-key contract probe passed for both providers on 2026-07-15; this is not production deployment, task-quality evaluation, or provider legal approval.
- No country or fact is published and no fact embedding has been produced. The answer endpoint therefore fails closed before provider spend. There is no ingestion/indexing worker, reviewer UI, conversational memory, general reranker model, provider invoice reconciliation, alert delivery, or production evaluation yet.
- NVIDIA hosted trial rights and Groq privacy/DPA, retention, region, and model-license review remain launch gates. Sensitive documents are blocked by default.
- Only Groq text and NVIDIA embeddings are supported; there is no secondary text-provider fallback.
- Recommendation scoring is a provisional hand-weighted heuristic. A deterministic TF-IDF training/retrieval candidate and registry policy exist, but only test fixtures have run; there is no approved real dataset, promoted artifact, independent product-quality evaluation, calibration, subgroup evaluation, drift monitoring, or serving integration.

## Commercial and documents

- Razorpay code, persistence, hosted Checkout, webhooks, owner reconciliation, and cycle-end cancellation exist, and configured test weekly/monthly plans pass read-only verification. Test mode is the default; no full test payment/webhook lifecycle, live deployment, KYC, or live-mode approval is claimed.
- Refunds, disputes, chargebacks, tax invoices, upgrades/downgrades, immediate cancellation, monitoring, and support operations are absent. Scheduled reconciliation exists but is disabled until live/test configuration is verified; ambiguous creations without a provider ID still require operator review. Promotion evaluation still lacks transactional redemption persistence.
- PDF code validates a document model only; it does not render or deliver a PDF.
- Auth code supports password, magic-link, recovery, optional Google OAuth, and global sign-out, but custom SMTP, provider credentials/consent screen, callback allowlists, CAPTCHA, and production rate-limit settings require owner-controlled Supabase/provider configuration and live smoke tests.
- Private PDF/DOCX/PNG/JPEG upload uses an authenticated, rate-limited two-hour capability into the 10 MiB quarantine bucket. Malware scanning, content validation, document promotion/extraction, generated-artifact writers, signed download, export, and retention jobs do not exist yet; quarantine upload is not verification.

## Quality and operations

- Unit tests cover selected primitives, pgTAP tests exist, and the public desktop/mobile Playwright WCAG suite passes locally. Disposable hosted tests verify password-auth/private-Storage behavior and roadmap persistence, progress, immutable versioning, and cross-user RLS with cleanup. The roadmap migration and remote database lint pass, but authenticated desktop/mobile visual QA is still required because the in-app browser runtime was unavailable in the implementation session. Browser email-confirmation/recovery E2E, production provider contracts, load tests, visual regression, manual screen-reader review, and disaster-recovery evidence remain absent.
- CI and protected production workflow definitions exist but have not run against a connected remote repository. Production observability, email integration, analytics, a general rate-limit service, support tooling, an incident system, and production deployment are not evidenced.
- The readiness endpoint performs a live public Supabase `countries` query, but it does not prove authenticated RLS paths, backup/restore, Storage upload completion, or every migration contract.
- Security headers exist, but CSP permits inline scripts/styles and production compatibility/hardening requires review.
- Legal, privacy, source-permission, tax, payments, accessibility, penetration, backup restore, and incident drills remain human launch gates.

See `LAUNCH_CHECKLIST.md` for the evidence required to close these limitations.
