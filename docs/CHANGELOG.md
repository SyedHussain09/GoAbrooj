# Changelog

## 2026-07-15 - Age-neutral onboarding and restrained product language

- Removed the adult-age gate from sign-up, onboarding validation, the authenticated API, and the canonical database procedure; the legacy age-attestation table is removed by migration.
- Replaced sparkle and brain-style assistant branding with a plain Career Desk and Career Roadmap experience.
- Kept optional model processing explicit in consent and privacy copy without presenting it as the product identity.
- Added working account preferences for reduced motion, service email, and marketing consent with an atomic hosted database procedure.
- Added a link-only free-learning directory for the official SWAYAM and Skill India Digital catalogs without copying or inventing course metadata.
- Passed a disposable signed-in production-browser journey covering onboarding, roadmap generation and progress, Career Desk, preferences, Razorpay test-subscription creation, provider-returned terms, and unactivated-record cleanup.

## 2026-07-15 - Luxury homepage and direct product entry

- Removed the decorative workspace mockup and the four step advice section from the public homepage.
- Rebuilt the first view around the supplied green and gold brand identity with restrained typography, fine lines, minimal ornament and no generated illustration.
- Rewrote homepage, header, footer and social preview copy in shorter natural sentences without long dash styling or generic AI slogans.
- Connected every homepage choice directly to a real account, guide, Career Coach, recommendation, roadmap or official source route.
- Kept the homepage server rendered with no added client state, placed its styles in a route specific CSS module, and passed the complete desktop and mobile browser suite.

## 2026-07-15 - Premium product redesign and operational Career Desk

- Replaced the editorial beige landing experience with a responsive navy, white, indigo, teal, and restrained-gold product system for private career planning.
- Rebuilt the home experience, authenticated shell, official-source registry, contact routes, and account screens; every visible primary action now resolves to a real route or email/copy action.
- Added explicit password-field labels, confirmation validation, show/hide controls, and safe callback-origin handling for production and loopback authentication flows.
- Added an authenticated, consent-gated Career Desk backed by the allowlisted budget-controlled Groq adapter, structured output validation, restricted-topic routing, and explicit decision-support boundaries.
- Corrected mobile content-grid overflow and small-label contrast, then passed all 18 production-browser desktop/mobile interaction and WCAG 2.1 AA checks.
- Live-verified disposable-user Auth and private Storage isolation, roadmap persistence/versioning/RLS, both Razorpay test plans, Groq text generation, and NVIDIA 2,048-dimensional embeddings without logging credentials or model output.

## 2026-07-15 - Search identity and evidence-first discovery

- Integrated the supplied GoAbrooj logo as the stable header/footer mark, favicon family, web-app icons, crawlable Organization logo, and social-sharing identity without generative alteration.
- Added a people-first career, study-abroad, work-abroad, and opportunity-verification guidance hub with useful internal pathways and explicit outcome limitations.
- Moved `WebSite` and `Organization` structured data to the canonical home page, aligned public titles and descriptions with page intent, removed ignored meta keywords, and expanded the public sitemap.
- Added a production owner runbook for Google Search Console Domain-property DNS verification, sitemap submission, URL inspection, identity checks, monitoring, and spam-safe growth.
- Corrected live brand and contact-page text contrast, then passed the expanded public-route WCAG 2.1 AA and horizontal-overflow suite on desktop and mobile Chromium.

## 2026-07-15 - Fail-closed production security gate

- Added a production-only configuration audit that blocks deployment for test Razorpay keys, missing reconciliation or monitoring, stale secret rotation, reused server secrets, missing owner approvals, unsafe logging, or unapproved high-risk features.
- Made Netlify production builds run the security gate while leaving test-safe deploy previews on the ordinary build path.
- Strengthened CSP coverage for dynamic Next.js responses, narrowed remote image/media origins, added cross-origin and legacy plug-in protections, and forced private no-store/noindex behavior on API and authentication routes.
- Changed initial HSTS rollout to a reversible apex-only policy until `www` and every intended subdomain have verified HTTPS; preload remains a later explicit owner action.

## 2026-07-15 - Contact, support, and public SEO polish

- Added a responsive, static contact and feedback experience with direct product-help, issue-report, feedback, and security-report email routes to `goabrooj@gmail.com`.
- Added explicit guidance preventing users from emailing credentials, identity documents, payment details, or other sensitive data.
- Connected contact discovery through desktop navigation, mobile navigation, the footer, sitemap, canonical metadata, public accessibility coverage, and ContactPage structured data.
- Expanded site metadata, organization and website structured data, crawler directives, a generated social-sharing image, and a generated application icon without adding client JavaScript to the contact page.

## 2026-07-15 - Smart Roadmap vertical slice

- Replaced the roadmap placeholder with a responsive, dependency-aligned execution timeline, progress ring, evidence badges, checklists, private notes, status controls, and profile-driven regeneration.
- Added deterministic roadmap generation from the current role, active goal, skills, weekly learning time, budget, timeline, and exact jurisdiction, including parallel windows, external waits, and infeasible-target warnings.
- Added atomic versioned roadmap, step, and progress persistence with owner-only RLS, topological dependency validation, restricted mutation grants, authenticated same-origin APIs, and pgTAP cross-user tests.
- Kept unpublished mobility requirements visibly in framework status so the product never converts an AI or rules-engine suggestion into an eligibility, visa, admission, or employment claim.
- Applied and remotely linted the hosted schema, added explicit server-only verification access, made archived progress immutable at the RLS layer, and passed a disposable live-user test for persistence, progress, regeneration, and cross-user denial.

## 2026-07-15 - Low-cost grounded AI/RAG foundation

- Added real bounded Groq/OpenAI-compatible text and NVIDIA embedding adapters with pinned models, contract validation, timeouts, bounded retries, redacted errors, token/latency accounting, and estimated text cost.
- Added private atomic daily global/per-user request, output-token, and estimated-cost reservations plus append-only usage telemetry in hosted Supabase.
- Added a 2,048-dimensional half-vector HNSW store and service-only exact-jurisdiction hybrid retrieval over current published reviewed facts and approved official sources.
- Added an authenticated, consent-gated answer route where the model may only select retrieved fact IDs and application code deterministically returns exact stored claims/citations.
- Added a secret-safe live provider verifier and kept AI/RAG disabled until private credentials, published facts, evaluation, privacy/legal approval, and production monitoring are complete.
- Replaced an NVIDIA embedding endpoint that returned HTTP 410 with the account-available `nvidia/llama-nemotron-embed-1b-v2`; live probes then passed for Groq text and 2,048-dimensional NVIDIA embeddings without logging keys or output.
- Removed OpenRouter and Gemini from the type system, runtime routing, environment schema/example, private local environment, database provider allowlist, and operating documentation so the AI surface contains only the two live-verified providers.

## 2026-07-14 - Hosted Supabase foundation

- Applied five reviewed migrations to hosted Supabase after correcting a PostgreSQL reserved-column name and a webhook output-column ambiguity.
- Verified 40 public tables with no RLS gaps, 45 public policies, three Storage policies, six private buckets, India/UAE validation rows, the Auth user trigger, onboarding RPC, upload-intent RPC, and public Data API access.
- Confirmed hosted email signup with confirmation enabled, healthy JWKS, and a clean remote database lint result.
- Added a reusable read-only remote foundation verification query and pinned Supabase CLI 2.109.1.
- Added staged Supabase-only verification and a disposable hosted Auth/Storage flow covering password sign-in, profile creation, global sign-out, signed upload, private owner access, anonymous/cross-user denial, deletion, and automatic account cleanup.
- Kept authenticated email-flow E2E, Docker-backed pgTAP, custom SMTP/callback smoke tests, and deployment-scoped server-secret verification as explicit remaining gates.

## 2026-07-14 — browser and provenance hardening

- Added desktop/mobile Chromium coverage for public routes, WCAG 2.1 AA scanning, overflow, and navigation; corrected discovered contrast and mobile-menu test defects.
- Added fail-closed India and UAE country-pack manifests and synchronization validation.
- Added private immutable source artifacts, quality results, lineage, reviewer promotion, and lease-owner fencing for approved ingestion jobs.
- Added a provenance-required TF-IDF retrieval candidate and a recommendation readiness endpoint that returns insufficient evidence while country packs remain unapproved.

All notable repository changes should be recorded here. The project is prelaunch and does not yet use released semantic versions.

## 2026-07-14 - Foundation and documentation baseline

### Present in the repository

- Created the pnpm/Node 24 workspace and Next.js 16 public/authenticated application foundation.
- Added environment validation, secret-boundary checks, security headers, redaction, timing-safe HMAC helpers, SSRF-safe bounded fetching, and package import-boundary checks.
- Added Supabase schema/RLS/storage foundations, atomic adult onboarding, initial India/UAE jurisdiction/source candidates, ingestion jobs, and pgTAP policy tests.
- Added deterministic evidence validation, provisional recommendation scoring/diversity, timeline DAG planning, Razorpay verification/promotion primitives, PDF model validation, and disabled-by-default AI policy routing with unit tests.
- Added provenance-required TF-IDF occupation/skill training, retrieval, evaluation, fixture tests, and a fail-closed artifact promotion policy; no production artifact is promoted.
- Added a test-default Razorpay Subscriptions integration with provider-backed plan prices, application idempotency, hosted Checkout terms review, Checkout/webhook HMAC verification, minimized event dedupe, durable state/entitlements, owner reconciliation, and cycle-end cancellation.
- Added bounded scheduled subscription reconciliation, strict INR/key separation, fail-closed equal-timestamp handling, and streaming JSON request limits.
- Added outage-aware Supabase Auth, magic links, optional Google OAuth, password recovery, global sign-out, live readiness, and private signed upload intents.
- Added Netlify scheduled/background source fetch scaffolding and truthful degraded public/private UI.

### Documentation added

- Added product, data dictionary/governance, country-pack, privacy, AI/provider, ML/evaluation, payments, PDF, SEO/design, incident/runbook/cost, launch, limitations, README, and contribution documentation.
- Recorded official-source rights constraints and provider production/legal gates without claiming integrations or country coverage are complete.

### Not released

- No production deployment, published country pack, live AI/RAG, trained ML model, working subscriptions, PDF renderer, uploads, or operational readiness is claimed.
