# Architecture decision record

Last reviewed: 2026-07-15

## ADR-001: Greenfield pnpm workspace

**Status:** accepted.

The inspected directory contained no repository or application. GoAbrooj starts as a pnpm workspace with one Next.js application and only domain packages that enforce a real boundary. Turborepo is deferred until build telemetry demonstrates a caching benefit. Node 24 LTS and pnpm 11 are pinned for reproducible CI.

## ADR-002: Next.js 16 App Router on Netlify

**Status:** accepted.

Use React Server Components by default, Route Handlers for the application API, and `proxy.ts` only for lightweight Supabase session refresh. Netlify's current OpenNext adapter supports App Router, streaming, Server Actions, Route Handlers, ISR, and Turbopack without the legacy Next plugin. Scheduled Functions coordinate bounded work; background functions checkpoint batches in Supabase.

Sources: [Next.js 16 installation](https://nextjs.org/docs/app/getting-started/installation), [Next.js 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16), [Next.js on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), [Netlify Scheduled Functions](https://docs.netlify.com/build/functions/scheduled-functions/).

## ADR-003: Supabase is identity and data authority

**Status:** accepted.

Use `@supabase/ssr`, browser and user-scoped server clients, `getAll`/`setAll` cookie adapters, and verified claims for authorization. Secret-key clients are isolated to explicitly privileged modules and can never inherit a user session. Every exposed table has RLS plus explicit grants. Migrations are the schema source of truth.

Sources: [Supabase SSR client](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## ADR-004: Evidence before generation

**Status:** accepted.

The recommendation baseline is deterministic and explainable. High-risk statements are assembled only from published fact records linked to immutable source versions. Retrieval filters publication state, date, tier, and jurisdiction before any AI call. Insufficient or conflicting evidence returns an honest no-answer response.

## ADR-005: Link-only is the default source mode

**Status:** accepted.

An official domain is not an open-data license. Source records may be published as reviewed links and metadata, while text, course catalogs, recruiter records, or job data are ingested only when an official API, downloadable licensed dataset, or written permission permits it. MOHRE open data can be used under its published attribution conditions; NCS user-submitted jobs are not described as government-verified; SWAYAM, Skill India, Passport Seva, and eMigrate remain metadata/link-only pending permission and legal review.

## ADR-006: Provider-independent AI with fail-closed routing

**Status:** accepted.

AI and RAG are disabled by default. Providers and exact models are server allowlists, not hardcoded product facts. Routing considers privacy, region, capability, health, budget, retention, and model lifecycle—not price alone. No sensitive documents are sent until consent, provider terms, and privacy configuration permit it.

**2026-07-15 amendment:** The concrete low-cost evaluated route is Groq `openai/gpt-oss-20b` for constrained text selection and NVIDIA `nvidia/llama-nemotron-embed-1b-v2` for 2,048-dimensional retrieval embeddings. This replaces the initial NVIDIA-first text preference and the retired NVIDIA embedqa endpoint. OpenRouter and Gemini support are removed rather than retained as inactive fallbacks. The model can select only identifiers from service-side retrieved, published facts for one exact jurisdiction; application code assembles final stored claims/citations and rejects unknown IDs. Atomic database reservation occurs before provider work so concurrent requests cannot bypass daily global, per-user, token, or estimated text-cost ceilings.

## ADR-007: Billing state is server-authoritative

**Status:** accepted.

Razorpay subscription creation uses an application idempotency key because generic subscription idempotency is not documented. Webhooks verify HMAC-SHA256 over the exact raw body, deduplicate the provider event ID, store quickly, and process asynchronously. `HUSSAINAROOJ` creates a time-bound promotional entitlement without a payment mandate.

Sources: [Razorpay create subscription](https://razorpay.com/docs/api/payments/subscriptions/create-subscription/), [webhook validation](https://razorpay.com/docs/webhooks/validate-test/), [webhook best practices](https://razorpay.com/docs/webhooks/best-practices/).

## ADR-008: Real ML means evaluated artifacts

**Status:** accepted.

The launch ranker is an honest weighted baseline, not marketed as trained ML. Offline Python training, feature generation, evaluation, calibration, and artifact promotion live under `ml/`. A learned model cannot be promoted until lawful, consented labels and a reproducible evaluation set exist. No accuracy claim is displayed without measured evidence.
