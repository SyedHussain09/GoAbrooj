# Country-pack publication standard

Last reviewed: 2026-07-14

A country pack is a versioned set of jurisdiction-specific sources, reviewed facts, user disclosures, operations, and tests. A regional label is never a legal authority. States, provinces, emirates, free zones, devolved administrations, and supranational rules receive explicit jurisdiction records where they materially change the answer.

## Required pack manifest

- Country code, supported origin/destination directions, route types, languages, and named owner.
- Competent authorities for immigration/residency, labour/work permits, education/recognition, public employment, complaints/fraud, professional licensing, taxation/social protection when in scope, and official statistics.
- Source record for every URL: tier, exact jurisdiction, collection mode, license/terms decision, attribution, last/effective date, review frequency, and fallback contact.
- Supported claims and explicitly unsupported questions.
- Country-specific privacy, consumer, age, payments, AI/data-transfer, accessibility, and marketing review.
- Change-detection rules, escalation owner, stale thresholds, and rollback/suspension process.

## Mandatory publication gates

Every gate must pass; a numeric `publication_gate_score` cannot override a failed mandatory gate.

1. **Authority:** responsible Tier A/B sources are identified for every high-risk topic in scope.
2. **Rights:** collection/reuse mode is approved. Unknown terms default to link-only; link restrictions are honored.
3. **Jurisdiction:** country and all material subjurisdictions are modeled and tested against mixing.
4. **Evidence:** exact versions, effectivity, freshness, conflicts, and claim-level citations are available.
5. **Human review:** named qualified reviewer approves high-risk facts and representative journeys.
6. **Safety:** no-answer, stale, conflict, fraud warning, complaint, and official-verification paths are tested.
7. **Product truth:** UI, sitemap, structured data, sales, and support material describe only the supported slice.
8. **Operations:** refresh, change alert, incident suspension, audit, deletion/export, and support ownership are exercised.
9. **Quality:** evaluation set passes the thresholds approved in `EVALUATION.md`; accessibility/performance checks pass on country pages.
10. **Legal:** counsel signs off on the jurisdiction-specific release and source permissions.

## Status meanings

- `framework_only`: schema and research framework exist; no public guidance claim.
- `in_validation`: sources or workflows are under review; do not advertise support.
- `published`: every mandatory gate has evidence, an approver, and a review date.
- `suspended`: previously published guidance is withdrawn from decisions while a material issue is investigated.

## Initial pack truth

India and the UAE are seeded as `in_validation` with a gate score of zero. Seeded sources are pending content review and link-only. No country pack is published.

India candidates such as NCS, eMigrate/MEA, Passport Seva, Skill India, SWAYAM, and NPTEL do not provide a general permission to bulk republish merely because they are official. Current research keeps them link/metadata-only pending the relevant terms, written permission, or an official licensed feed. NCS listings must not be described as government-verified jobs.

For the UAE, only files expressly released as open data under the applicable MOHRE, ICP, or federal license may be ingested under that license. Ordinary MOHRE, ICP, and u.ae webpages remain separate protected content. UAE federal and emirate/free-zone responsibilities must not be collapsed.

## Review record

Publication approval must record the manifest version, data snapshot, automated test result, human reviewers, counsel decision, unresolved exceptions, approval time, next review, and emergency suspension owner. Evidence is retained as an audit record subject to the approved retention schedule.
