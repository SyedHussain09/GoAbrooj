# GoAbrooj architecture

Last reviewed: 2026-07-15

GoAbrooj is a source-grounded decision system. It separates user experience, deterministic decision logic, reviewed evidence, privileged integrations, and asynchronous operations so that no LLM or browser state becomes an authority.

```mermaid
flowchart LR
  U["User or reviewer"] --> W["Next.js App Router on Netlify"]
  W --> A["Supabase Auth"]
  W --> D["PostgreSQL + RLS"]
  W --> S["Private Supabase Storage"]
  W --> R["Recommendation and roadmap packages"]
  R --> E["Evidence retrieval and jurisdiction guard"]
  E --> D
  R --> P["Server-only AI provider router"]
  P --> G["Groq allowlisted text model"]
  E --> N["NVIDIA query embeddings"]
  Q["Scheduled coordinator"] --> J["Leased job rows"]
  J --> B["Checkpointed background worker"]
  B --> F["Approved-source fetch and parse"]
  F --> V["Draft source version and fact review"]
  V -->|reviewer approval| D
  X["Razorpay webhook"] --> H["Raw-body signature and event inbox"]
  H --> D
```

## Runtime boundaries

- `apps/web`: public pages, authenticated application, reviewer UI, Route Handlers, and Supabase SSR clients.
- `packages/config`: separate client/server environment schemas and feature switches.
- `packages/security`: redaction, request IDs, SSRF controls, webhook primitives, authorization helpers, and import-boundary enforcement.
- `packages/evidence`: evidence contracts, jurisdiction filters, lifecycle rules, citation validation, hybrid retrieval interfaces, and honest no-answer behavior.
- `packages/recommendations`: versioned feature definitions, weighted launch ranker, diversity reranking, explanations, and model-artifact inference.
- `packages/workflows`: typed answer, roadmap, ingestion, PDF, and billing state machines.
- `packages/payments`: Razorpay adapter contracts, signature verification, idempotency, entitlements, trials, and promotion rules.
- `packages/ai`: disabled-by-default real provider adapters, allowlists, circuit breakers, policy bounds, usage estimates, and structured-output validation.
- `packages/database`: generated Supabase types and user/admin client boundaries.
- `packages/pdf`: deterministic document model and React PDF renderer.
- `netlify/functions`: short coordinators and bounded background workers; domain logic stays in packages.
- `supabase/migrations`: canonical schema, grants, RLS, functions, indexes, buckets, and seed-safe reference data.
- `ml`: offline training/evaluation only. Netlify never trains models.

## Request flow

1. Proxy refreshes Supabase cookies and performs no full authorization decision.
2. A Server Component or Route Handler verifies claims, validates input with Zod, applies rate/idempotency policy, and calls a domain package.
3. The domain package loads only required columns through a user-scoped data port.
4. Evidence retrieval embeds the query, then a service-only database function filters user and target jurisdiction, goal, publication state, source tier, freshness, conflicts, and approved source mode before semantic/lexical ranking.
5. A constrained text call may select only IDs from that bounded reviewed set. AI receives no secrets, arbitrary tools, arbitrary URLs, or unrestricted source text.
6. Application code rejects unknown IDs and jurisdiction mixing, then assembles exact stored claims and citations deterministically; model prose is never the authority.
7. An atomic reservation is written before paid work and finalized with structured, redacted usage metadata afterward.

## Data invariants

- `auth.uid()` ownership is enforced by RLS, never by a browser-supplied user ID.
- Source versions are immutable. Facts point to exact versions and lifecycle states.
- High-risk extracted facts cannot transition to `published` without a reviewer identity.
- Recommendation runs preserve feature-version, weight/model-version, evidence IDs, and explanations.
- Roadmaps are versioned DAGs; source drift marks only affected steps for review.
- Entitlements derive from verified database events, not client checkout state.
- Generated files use random owner-scoped paths in private buckets and short signed URLs.

## Degraded modes

- Missing Supabase configuration: public site remains available; sign-in and personalized features show setup-unavailable state.
- AI disabled or unavailable: deterministic recommendations, evidence search, rule explanations, and roadmap skeletons remain available.
- Stale or insufficient evidence: risky answer fails closed with checked sources and next actions.
- Background worker outage: durable queued job remains resumable; user sees status instead of a false success.
- Payment provider outage: existing verified entitlement remains readable; new paid actions pause safely.
