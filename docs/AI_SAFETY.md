# AI safety

Last reviewed: 2026-07-14

AI is optional presentation and extraction assistance, never the authority for an employment, education, immigration, licensing, or payment decision. The current repository contains policy interfaces and a fail-closed router, but no live provider adapter or user AI route.

## Non-negotiable rules

- Deterministic authorization, country policy, hard constraints, evidence filtering, and entitlement checks run outside the model.
- A model sees only the minimum approved context for one task and jurisdiction.
- No arbitrary URL, shell, database, payment, email, or publication tool is exposed to model output.
- Output must match a task-specific schema, cite only retrieved source-version IDs, and pass jurisdiction/freshness/risk validators.
- High-risk claims require current Tier A/B published evidence and human source review.
- Insufficient or conflicting evidence returns a structured no-answer, not a plausible completion.
- Sensitive-document processing stays disabled until consent, provider terms, retention, region, deletion, and redaction controls pass review.
- GoAbrooj does not store hidden chain-of-thought. Store inputs/outputs only when approved; otherwise retain structured decisions, evidence IDs, concise explanations, usage, and redacted errors.

## Main risks and controls

| Risk                                   | Required control                                                                                          |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Hallucinated facts/citations           | Retrieval-ID allowlist, claim/source join validation, no-answer path                                      |
| Jurisdiction mixing                    | Country + subjurisdiction filter before prompt and after output                                           |
| Prompt injection from sources/uploads  | Treat content as data, strip instructions, no tools, schema validation, adversarial tests                 |
| Automated harmful employment decisions | Human supervision; no eligibility/rejection decision solely from AI; appeal/correction path               |
| Bias/proxy discrimination              | Feature review, subgroup evaluation where lawful, remove protected/proxy attributes, qualitative red team |
| Data leakage                           | Purpose minimization, redaction, consent, provider allowlist, retention/ZDR review, secret-free prompts   |
| Denial of wallet                       | Per-task/user/day limits, token caps, timeout, bounded retry, circuit breaker, emergency switch           |
| Provider drift                         | Pinned model IDs, versioned prompts/schemas/evaluation, controlled promotion and rollback                 |
| Over-reliance                          | Visible sources, uncertainty, date, alternatives, independent-platform disclaimer                         |

## Execution sequence

Authenticate -> authorize -> confirm purpose/consent -> resolve exact jurisdiction -> retrieve published current evidence -> apply deterministic rules -> construct bounded prompt -> call enabled/allowlisted provider -> validate schema/citations/safety -> return or fail closed -> record redacted audit and cost metadata.

## Human review and redress

Users must be able to correct profile inputs and challenge a recommendation or source. Reviewers decide fact publication and country release, not the model. A support process must distinguish a factual correction, source dispute, profile correction, algorithmic concern, billing dispute, and security/privacy request.

## Release gate

No AI task is enabled until its purpose, provider/model, data class, prompt/schema, evidence rules, evaluation set, red-team cases, limits, fallback behavior, privacy terms, owner, monitoring, and rollback are approved. Passing unit tests for the router is not approval to send production data.
