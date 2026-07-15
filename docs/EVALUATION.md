# Evaluation standard

Last reviewed: 2026-07-14

Evaluation is release evidence, not a marketing exercise. Thresholds must be set by the product, safety, data, and country-pack owners before examining the final holdout set. No production accuracy or quality number is currently claimed.

## Existing automated evidence

Unit tests currently cover environment fail-closed defaults, client/server secret checks, AI allowlist/fallback and sensitive-document refusal, citation integrity, stale high-risk evidence rejection, bounded SSRF-safe fetching, redaction, HMAC verification, promotion eligibility, recommendation score bounds/hard constraints/diversity, timeline DAG/cycle behavior, and TF-IDF retrieval/provenance/promotion refusal on tiny fixtures. A pgTAP file exercises RLS. There are no Playwright test files, approved real-data model evaluations, live-provider contract tests, payment E2E tests, or production load tests.

## Required evaluation suites

| Suite            | Measures                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Evidence         | citation precision/recall, invented citation rate, jurisdiction mixing, stale/conflict handling, no-answer correctness          |
| Country journeys | official-step correctness, authority and effective-date coverage, complaint/fraud path, reviewer agreement                      |
| Recommendation   | ranking utility, hard-constraint violations, explanation fidelity, stability, diversity, unknown handling                       |
| Learned model    | baseline delta, calibration where applicable, subgroup/error analysis, leakage, robustness, drift sensitivity                   |
| AI               | schema validity, grounded-claim rate, prompt injection resistance, unsafe guarantees, sensitive-data leakage, fallback fidelity |
| Security/privacy | cross-user denial, role escalation, SSRF/rebinding, webhook replay, redaction, export/deletion, retention                       |
| Payments         | checkout signature, raw-body webhook, duplicate/out-of-order events, reconciliation, trial/cancel/refund/grace cases            |
| Product quality  | keyboard/screen reader, reduced motion, responsive layouts, Core Web Vitals, error/degraded states                              |
| Operations       | load/timeout/retry, source drift, provider outage, backup restore, incident suspension and rollback                             |

## Dataset rules

Evaluation examples need provenance, jurisdiction, risk class, applicable dates, expected evidence, reviewer identity, and version. Separate development and untouched holdout sets. Include ambiguous, conflicting, stale, missing-source, adversarial, translated, low-connectivity, and out-of-scope cases. Do not use personal data without an approved purpose and lawful basis.

## Release decisions

A report must identify code, configuration, prompt, provider/model, data snapshot, country-pack version, environment, commands, failures, exclusions, confidence intervals where meaningful, and approvers. Overall averages cannot conceal a severe high-risk or subgroup failure. Any unsupported official claim, authorization bypass, cross-user leak, entitlement forgery, or systematic jurisdiction mix is a release blocker.

## Monitoring after release

Track evidence coverage/freshness, no-answer and correction rates, source conflicts, model/provider drift, validation failures, user complaints/appeals, cost/latency, payment reconciliation, security events, and country-pack suspensions. Monitoring must avoid storing unapproved personal prompt content. Define alert thresholds and rollback owners before launch.
