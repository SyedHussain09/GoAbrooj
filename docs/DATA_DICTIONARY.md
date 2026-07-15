# Data dictionary

Last reviewed: 2026-07-14  
Schema authority: ordered files in `supabase/migrations/`

The migration is authoritative; this document groups tables by purpose. All public-schema tables have RLS enabled. UUID identifiers are internal pseudonymous identifiers, not anonymity guarantees.

## User and consent data

| Table                     | Important fields                                                                               | Classification and access                                                    |
| ------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `profiles`                | display name, citizenship/current country, city, education, experience, role, onboarding state | Personal; owner read/write                                                   |
| `user_roles`              | user, role, grantor/time                                                                       | Security-critical; user can read own role; assignment is not client-writable |
| `user_consents`           | purpose, decision, policy version, time, request ID                                            | Personal/compliance record; append and owner-read                            |
| `user_preferences`        | language, reduced motion, service/marketing email choices                                      | Personal; owner read/write                                                   |
| `user_skills`             | supplied skill, normalized form, evidence status                                               | Personal career data; owner read/write                                       |
| `career_goals`            | mode, target role, timeline, active state                                                      | Personal; owner read/write; one active goal                                  |
| `mobility_goals`          | origin/destination, work/study/comparison, active state                                        | Personal and potentially sensitive by context; owner read/write              |
| `destination_preferences` | country and priority                                                                           | Personal; owner read/write                                                   |
| `user_constraints`        | budget band, weekly hours, JSON metadata                                                       | Personal/sensitive-by-context; owner read/write                              |
| `document_upload_intents` | canonical quarantine path, MIME type, declared bytes, two-hour expiry                          | Security record; owner read, function-only insert                            |

The current product intentionally does not define fields for exact date of birth, passport number, government identity number, card data, religion, caste, health, biometrics, or precise location.

## Jurisdiction and evidence data

| Table             | Purpose                                                                                                                     | Publication rule                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `countries`       | ISO-like country code, launch state, manual gate score                                                                      | Publicly readable; state is framework/in-validation/published/suspended        |
| `jurisdictions`   | country/state/province/emirate/free-zone/supranational hierarchy                                                            | Active rows publicly readable                                                  |
| `source_licenses` | reviewed reuse terms and attribution flags                                                                                  | Reviewer-managed; license review may be unknown                                |
| `sources`         | authority, title, canonical URL, jurisdiction, tier, lifecycle, collection mode, owner                                      | Public only when approved or approved-link-only                                |
| `source_domains`  | exact approved host and subdomain flag                                                                                      | Public only for an approved source; worker currently uses exact hosts          |
| `source_versions` | content hash, fetch/publication/effective dates, parser version, license snapshot, redirects, freshness, immutable metadata | Public only for fully approved sources                                         |
| `facts`           | normalized claim, structured value, risk, status, effectivity, reviewer                                                     | Public only when `published`; approval/publish requires reviewer identity/time |
| `fact_sources`    | fact-to-version link, locator, minimal excerpt (max 2,000 chars)                                                            | Public only for published fact                                                 |
| `fact_conflicts`  | incompatible fact pair, resolution, reviewer                                                                                | Reviewer-only                                                                  |
| `review_tasks`    | entity, risk, assignee, status, decision                                                                                    | Reviewer-only                                                                  |

## Taxonomy and recommendation data

| Table                         | Purpose                                                                | Access                               |
| ----------------------------- | ---------------------------------------------------------------------- | ------------------------------------ |
| `occupations`                 | external taxonomy/code, title, family, description, publication status | Public only when published           |
| `occupation_skills`           | occupation skill importance and optional source version                | Public only for published occupation |
| `recommendation_runs`         | user, goal, feature/model version, jurisdiction, status, times         | Owner-read                           |
| `recommendation_candidates`   | occupation, rank, score, eligibility, hard failures                    | Owner via parent run                 |
| `recommendation_scores`       | feature value, weight, contribution                                    | Owner via parent run                 |
| `recommendation_explanations` | ordered explanation text/type                                          | Owner via parent run                 |
| `recommendation_evidence`     | candidate-to-fact links and purpose                                    | Owner via parent run                 |

There is no trained-model artifact, label, experiment, prediction-feedback, conversation, roadmap, PDF, or deletion-request table in the current migration. Billing persistence is described below.

## Billing data

| Table                    | Purpose                                                                                                                             | Access                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `billing_subscriptions`  | Owner/provider IDs, provider price snapshot, cycles, state, period bounds, verified Checkout payment ID, reconciliation/event times | Owner-read; service-role-only mutation |
| `billing_entitlements`   | Transactionally derived premium state and valid-from/until                                                                          | Owner-read; service-role-only mutation |
| `billing_webhook_events` | Unique provider event ID, verified time, minimized normalized snapshot, processing result                                           | Service role only                      |
| `billing_payment_events` | Payment ID, status, amount/currency, captured flag linked to verified event                                                         | Service role only                      |

No card number, card token, bank details, payment email/contact, Checkout signature, or raw webhook body is persisted. Payment IDs are provider references, not card data.

## Ingestion and audit data

| Table                 | Purpose                                               | Current writer                                        |
| --------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| `ingestion_jobs`      | idempotency, lease, retries, availability, checkpoint | Scheduled/service-role functions                      |
| `ingestion_job_steps` | named step status/times/metadata                      | Background worker                                     |
| `ingestion_errors`    | category, redacted message, retryability              | Background worker                                     |
| `audit_logs`          | actor, action, entity, request, bounded metadata      | Schema exists; application write path not implemented |

The worker records fetch hashes and response metadata. It does not retain fetched body bytes in the database and does not extract facts.

## Storage buckets

All buckets are private and require the first path segment to equal the authenticated user ID for owner reads.

- `user-documents-quarantine`: PDF, DOCX, PNG, JPEG; 10 MiB; owner read/delete and reserved-path insert policies exist. The reservation function enforces a canonical owner path, MIME/extension agreement, size declaration, two-hour expiry, and ten intents per rolling hour.
- `user-documents-approved`: same types and limit; owner read policy exists; scanner/promotion writer is not implemented.
- `generated-pdfs`: PDF; 15 MiB; owner read policy exists.
- `generated-resumes`: PDF/DOCX; 15 MiB; owner read policy exists.
- `private-exports`: ZIP/JSON; 50 MiB; owner read policy exists.

Uploads are disabled by environment default. Bucket existence is not evidence of a complete scanning, generation, export, deletion, or retention workflow.
