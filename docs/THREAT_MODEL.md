# Threat model

Last reviewed: 2026-07-14

## Assets and trust boundaries

Protected assets include accounts, career profiles, private documents, roadmaps, conversations, billing entitlements, source review state, provider keys, model configuration, audit trails, and generated PDFs. Trust boundaries exist at the browser, Netlify request/runtime, Supabase Data API and Storage, direct database/migration job, AI providers, Razorpay, approved-source network fetches, and administrative review UI.

## Priority threats and controls

| Threat                            | Primary controls                                                                                 | Verification                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Credential leakage                | no real values in source; scoped Netlify variables; server-only imports; redacted logs; Gitleaks | secret scan, bundle scan, rotation drill |
| Broken access / RLS bypass        | deny-by-default RLS; verified claims; owner paths; distinct admin client                         | cross-user pgTAP and E2E                 |
| Admin escalation                  | immutable role assignments from client; MFA requirement; re-auth; audited mutations              | negative role tests                      |
| Prompt injection / data poisoning | sources are untrusted data; no arbitrary tools/URLs; lifecycle review; injection stripping       | adversarial corpus                       |
| Fabricated or stale guidance      | registry URLs only; immutable versions; citation/jurisdiction/freshness validators; fail closed  | evidence integrity tests                 |
| SSRF                              | approved HTTPS targets; DNS/IP checks before and after redirects; byte/time/redirect limits      | payload corpus and rebinding tests       |
| Malicious uploads                 | production disabled initially; type/magic/size/page controls; quarantine; scanner abstraction    | MIME/oversize/macro tests                |
| XSS / CSRF / redirect abuse       | React escaping; CSP; origin checks; SameSite cookies; approved redirect destinations             | security E2E                             |
| Webhook forgery/replay            | exact raw-body HMAC; timing-safe comparison; unique event IDs; async inbox                       | invalid and replay tests                 |
| Entitlement or coupon fraud       | server state machine; transactional redemption lock; rate limits; no client grants               | concurrency/idempotency tests            |
| Sensitive logging                 | structured allowlist fields; PII/key redaction; capped retention                                 | redaction tests and log review           |
| Denial of wallet                  | plan/user/task/global budgets; token caps; circuit breakers; emergency switch                    | usage-limit tests                        |
| Supply-chain compromise           | frozen lockfile; minimal dependencies; automated audit; pinned CI actions                        | CI audit and provenance review           |
| Source-domain takeover            | domain ownership checks; redirect history; review on material change                             | scheduled health checks                  |
| Provider outage / mismatch        | explicit health state; bounded retries; approved fallback; deterministic degraded mode           | contract and outage tests                |

## Residual risk

No software control proves a visa, job, admission, accreditation, recruiter honesty, or legal eligibility. Professional legal/privacy/accounting review, human country-pack review, source permissions, provider contracts, and operational monitoring remain launch gates. These limitations are disclosed rather than converted into product claims.
