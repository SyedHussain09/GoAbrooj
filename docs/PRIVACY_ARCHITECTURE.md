# Privacy architecture

Last reviewed: 2026-07-14  
Status: engineering baseline; not a legal compliance certification

## Scope and minimization

The current onboarding stores display name, citizenship/current country, optional city, education, experience, current role, self-reported skills, goal, destination, budget band, weekly learning time, and versioned consent decisions. It does not request a birth date or age attestation. Optional model-processing consent is separate from required service processing.

The schema intentionally has no exact date of birth, passport/government ID, card number, biometric, health, religion, caste, or precise-location field. Users should not place such data in free-text fields. Uploads and sensitive-document AI are disabled by default.

## Data flow

1. Supabase Auth supplies the session; server code verifies claims.
2. Zod validates onboarding input before a security-invoker database function writes the current user’s rows.
3. PostgreSQL RLS uses `auth.uid()` for owner-scoped records. Public evidence tables expose only approved/published states.
4. Private Storage buckets are non-public and owner-prefixed. The quarantine capability is locally enabled and its hosted owner/anonymous/cross-user behavior is verified; scanning, promotion, extraction, retention, and artifact-generation flows do not yet exist.
5. AI provider routing is disabled by default. Consent alone is insufficient: provider, model, purpose, region, terms, retention, and budget policy must also permit a call.
6. Razorpay should receive only billing/checkout data needed for payment. Billing routes are not implemented.

## Controls present in the repository

- Client/server environment separation and checks against public secret names or duplicate values.
- Supabase SSR with publishable browser key and server-side claim verification.
- Deny-by-default table RLS, explicit grants, private buckets, and cross-user pgTAP tests.
- No-store headers for `/app/*` and `/admin/*`.
- Structured redaction for common secret/token fields and bounded error messages.
- Provider and source collection feature switches default to off.
- Source fetch allowlists, public-network DNS checks, and response limits.

These controls do not replace a production penetration test, privacy impact assessment, subprocessor review, or jurisdiction-specific legal advice.

## Required production controls

- Publish accurate privacy notices and consent/purpose/version records for each supported market.
- Define controller/processor roles, lawful bases, under-18 exclusion, contact channels, and rights procedures.
- Complete vendor DPAs, transfer assessments, regional processing decisions, and provider retention/ZDR configuration.
- Implement authenticated access, correction, export, consent withdrawal, account deletion, backup propagation, and appeal/support workflows.
- Set and enforce retention for profiles, consents, recommendations, source audit records, logs, provider telemetry, billing records, files, and backups.
- Add rate limits, abuse controls, session/MFA policy for reviewers, audit-log writes/retention, monitoring, and incident notification procedures.
- Prevent sensitive values from entering analytics, URLs, logs, support tools, or AI prompts.

## Privacy-safe degraded behavior

When Supabase is unconfigured, the public site remains visible but private persistence is unavailable. When AI is disabled or consent is absent, deterministic functionality should remain available. When source rights are unclear, use reviewed link-only metadata. When deletion/export cannot be completed across every processor, do not claim that it can.

## Launch blockers

The current repository lacks complete deletion/export, retention enforcement, upload scanning, audit writes, provider execution, payment persistence, subprocessor configuration, production observability, and an approved privacy/legal assessment. These must be closed before handling production personal data.
