# GoAbrooj

GoAbrooj is a prelaunch career, education, and international-mobility planning platform. Onboarding is age-neutral and the repository is validating India and the UAE separately before any wider country is advertised as supported.

## Current status

Implemented foundations:

- Next.js 16 public site, Supabase SSR authentication, and authenticated onboarding.
- Password, magic-link, recovery, optional Google OAuth, global session revocation, live readiness, and private capability-based quarantine uploads.
- PostgreSQL schema, deny-by-default Row Level Security, owner-scoped private Storage buckets, source/fact review states, and pgTAP RLS tests.
- The hosted Supabase project has the reviewed migration chain, deny-by-default public tables, six private buckets, live India/UAE validation rows, private AI/RAG tables, and a clean remote database lint result.
- A disposable hosted test verifies password authentication, profile creation, global sign-out, signed private upload, owner download/delete, and anonymous/cross-user Storage denial with automatic cleanup.
- Deterministic packages for citation validation, recommendation scoring, timeline dependencies, Razorpay signature checks, promotion eligibility, PDF document-model validation, SSRF-safe fetching, redaction, and AI provider policy routing.
- A private Career Roadmap that turns the active Skill Passport and goal into a versioned dependency graph with realistic time windows, parallel steps, explicit official-verification boundaries, progress tracking, and private notes.
- Disabled-by-default Groq text and NVIDIA embedding adapters, atomic usage budgets, private telemetry, a service-only half-vector hybrid retrieval function, and an authenticated answer route that can only select exact reviewed facts for one jurisdiction.
- A provenance-required TF-IDF occupation/skill training, retrieval, evaluation, and promotion-gate candidate. Only test fixtures exist; no artifact is promoted for production.
- Test-default Razorpay Subscriptions routes and UI with provider-backed prices, application idempotency, signed Checkout/webhook verification, private billing state, entitlement derivation, reconciliation, and cycle-end cancellation.
- The disposable production-browser journey creates a Razorpay test subscription, verifies the provider-returned checkout terms, and removes the unactivated test record without charging money.
- A disabled-by-default scheduled source coordinator and lease-fenced Netlify background fetcher. For human-approved fetch sources it records immutable hashes, private snapshots, quality checks, and lineage; it does **not** parse, embed, review, or publish facts.
- A link-only free-learning directory for the official SWAYAM and Skill India Digital catalogs. GoAbrooj does not copy or label individual courses as verified.
- Public methodology, trust, privacy, security, pricing, and official-source policy pages.
- A production-browser journey that verifies sign-in, age-neutral onboarding, roadmap creation and progress, Career Desk output, saved preferences, and provider-backed test pricing with disposable data.

Not yet implemented or production-ready:

- Production-deployed AI configuration, published fact embeddings, an indexing worker, a production-trained ML artifact, or an approved real evaluation dataset. A bounded local live contract probe has passed for Groq text and NVIDIA embeddings.
- Razorpay live-mode/KYC configuration, test payment authorization and webhook delivery evidence, refund/invoice/dispute operations, reconciliation enablement, or production approval.
- PDF rendering, private download delivery, malware scanning, reviewer/admin UI, observability, custom email delivery, backup-restore evidence, or a production deployment. Authenticated desktop/mobile visual review and failure-path coverage remain before release.
- Confirmation/magic-link/recovery email E2E, custom SMTP delivery evidence, Docker-backed pgTAP execution, transactional promotion redemption, or Razorpay payment-webhook delivery evidence.
- Published India/UAE country packs or any additional market. India and UAE remain `in_validation`.

See [Known limitations](docs/KNOWN_LIMITATIONS.md) and the [delivery roadmap](docs/ROADMAP.md) before interpreting a package interface as a shipped feature.

## Architecture

The pnpm workspace separates browser UI, server-only configuration, deterministic domain logic, privileged integrations, source operations, and the Supabase data authority.

| Area                                | Location            |
| ----------------------------------- | ------------------- |
| Web application                     | `apps/web`          |
| Domain and security packages        | `packages/*`        |
| Database migrations and tests       | `supabase`          |
| Netlify source jobs                 | `netlify/functions` |
| Product and operating documentation | `docs`              |

The core invariant is: browser state, AI output, and machine extraction are never authorities. Published high-risk claims require reviewed Tier A/B evidence for the exact jurisdiction.

## Local development

Prerequisites are Node.js 24 and pnpm 11.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Copy `.env.example` to the git-ignored `apps/web/.env.local` and populate only the services you control. The public site runs without Supabase; private features display a truthful degraded state. Integrations are disabled by default. Verify configured Supabase Auth/REST/Storage and Razorpay plans without printing secrets:

```bash
pnpm integrations:verify
pnpm integrations:verify:supabase
pnpm integrations:test:auth-storage
pnpm integrations:verify:ai
```

Useful checks:

```bash
pnpm check
pnpm security:boundaries
pnpm db:test
pnpm security:secrets
```

`integrations:verify:ai` makes one minimal text request and one embedding request only when the private AI flags and credentials are present; it reports latency, tokens, and dimensions without output or secrets. `db:test` requires a running local Supabase stack. `security:secrets` uses Gitleaks when installed and a redacted source-tree fallback locally; CI retains the pinned full-history Gitleaks gate. No unavailable external service should be represented as passing.

## Documentation map

- [Product requirements](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md) and [decisions](docs/DECISIONS.md)
- [Country-pack standard](docs/COUNTRY_PACK_STANDARD.md), [source policy](docs/SOURCE_POLICY.md), and [data governance](docs/DATA_GOVERNANCE.md)
- [Privacy architecture](docs/PRIVACY_ARCHITECTURE.md), [AI safety](docs/AI_SAFETY.md), and [threat model](docs/THREAT_MODEL.md)
- [AI provider policy](docs/AI_PROVIDER_POLICY.md) and [AI/RAG runbook](docs/AI_RUNBOOK.md)
- [Payments](docs/PAYMENTS.md), [runbook](docs/RUNBOOK.md), and [launch checklist](docs/LAUNCH_CHECKLIST.md)
- [GitHub to Netlify quick start](docs/NETLIFY_QUICKSTART.md)

## Contributions and licensing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and `AGENTS.md` before making changes. This repository is private and `UNLICENSED`; no permission to copy, redistribute, or operate it is granted by the source tree.
