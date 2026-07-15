# Product requirements

Last reviewed: 2026-07-14  
Product stage: prelaunch foundation

## Product promise

GoAbrooj helps adults examine career, learning, study, employment, and international-mobility options using explainable deterministic logic and traceable official evidence. It does not guarantee employment, admission, accreditation, salary, a visa, or government approval and is not a government service or legal adviser.

The first validation slice is India as origin/current market and the United Arab Emirates as a destination. Global expansion is a country-pack program, not a single “international” rules engine.

## Primary users and jobs

- An adult in India records a minimal Skill Passport and practical constraints.
- A user compares possible career or mobility paths and understands why each was included, excluded, or uncertain.
- A user checks official steps and warning signals for an India/UAE route without mixing authorities or stale facts.
- A reviewer approves source permissions, versions, facts, conflicts, and country publication gates.
- An operator monitors ingestion, provider budgets, security events, billing state, and source drift.

## Functional requirements and current state

| Requirement         | Acceptance condition                                                                             | Repository state                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Account and profile | Supabase session is verified server-side; onboarding stores no birth date or age attestation     | Foundation implemented; hosted Auth and RLS verified                                                                 |
| Skill Passport      | Validated goal, profile, skills, destination, constraints, and versioned consent save atomically | Implemented for a limited IN/AE form                                                                                 |
| Source registry     | Every URL has authority, jurisdiction, tier, license/mode, owner, and lifecycle                  | Schema and four pending seed candidates implemented; no approved pack                                                |
| Ingestion           | Fetch only approved hosts with SSRF/size/time/redirect controls; create immutable draft versions | Bounded fetch and hash metadata implemented; parsing/publication absent                                              |
| Evidence answers    | Claim-level citations, current jurisdiction, freshness, conflicts, and honest no-answer          | Contracts and validator implemented; no user answer route/RAG                                                        |
| Recommendations     | Hard constraints, versioned features/weights, contributions, evidence, and alternatives          | Provisional deterministic scorer tested; no production pipeline/data                                                 |
| Roadmap             | Dependency DAG, duration ranges, external-wait warnings, version/source history                  | Timeline engine tested; persistence/UI generation absent                                                             |
| AI assistance       | Optional, consented, allowlisted, budgeted, schema-validated, and safely degradable              | Policy router only; providers disabled and no live adapters                                                          |
| Payments            | Server-created Razorpay subscription, verified checkout/webhooks, durable entitlement state      | Test-default integration, schema, UI, status, and cycle-end cancellation implemented; provider/live operations gated |
| Documents/PDF       | Deterministic branded model, citations, disclaimer, private owner path, expiry                   | Model validator only; renderer/delivery absent                                                                       |
| Country packs       | Mandatory authority/license/content/review gates pass for each jurisdiction                      | Standard defined; IN and AE remain in validation                                                                     |
| Accessibility/SEO   | Keyboard/screen-reader/responsive QA; index only reviewed public content                         | Semantic responsive foundation and sitemap/robots exist; automated E2E/a11y absent                                   |
| Operations          | Monitoring, backups, restore test, incident drill, deletion/export, legal owners                 | Documentation baseline only; external execution required                                                             |

## Product principles

1. Evidence before generation.
2. Deterministic rules before optional AI.
3. No answer is better than an unsupported answer.
4. Separate fit, eligibility, feasibility, preference, and uncertainty.
5. Collect the minimum data required for the selected goal.
6. A country is unsupported until its publication gate passes.
7. Subscription status never changes source ranking or factual conclusions.

## Launch success criteria

- All checks in `docs/LAUNCH_CHECKLIST.md` are evidenced, not merely checked.
- At least one narrow India/UAE journey has reviewed, current, claim-level Tier A/B sources and a tested no-answer path.
- Cross-user RLS, source lifecycle, webhook replay, deletion/export, backup restore, accessibility, performance, and incident exercises pass in the production-like environment.
- Counsel approves privacy, consumer, payments, source permissions, disclaimers, data transfers, and country claims.
- No marketing text implies unpublished country coverage or trained-model accuracy.

Business conversion, recommendation usefulness, evidence coverage, citation validity, stale-source rate, unsafe-answer rate, user correction rate, cost per completed journey, and support/incident rates should be measured after lawful analytics and a defined launch cohort. No numeric target is claimed yet.
