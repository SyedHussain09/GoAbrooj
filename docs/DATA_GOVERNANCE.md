# Data governance

Last reviewed: 2026-07-14

## Authorities and roles

- The product/data owner defines purpose, supported journeys, and risk appetite.
- A source steward records authority, terms, collection mode, provenance, and refresh cadence.
- A reviewer/admin is the only application role permitted by RLS to manage source licenses, sources, versions, facts, conflicts, and review tasks.
- Security/privacy owners approve access, retention, subprocessors, incident response, and data-subject procedures.
- Service-role jobs may perform narrowly scoped ingestion operations; service credentials never enter browser code.

Role rows are security-critical. The current schema has no client grant for assigning roles.

## Data principles

1. Purpose limitation and minimum collection.
2. Owner isolation by RLS and private path scope.
3. Immutable source versions and claim-level provenance.
4. Draft-by-default extraction and human approval for high-risk facts.
5. Country and subjurisdiction separation.
6. No hidden sale of profiles or pay-to-rank source influence.
7. Honest deletion, export, correction, and retention behavior before launch.

## Source lifecycle

`discovered` -> terms/security/content review -> `approved` or `approved_link_only` -> warning/stale/superseded/blocked/retired.

Facts move from extracted to validation and reviewer approval before publication. Material conflicts remain explicit. A stale/superseded high-risk fact cannot support a verified answer.

The present Netlify worker is intentionally narrower: it selects only `approved` + `approved_fetch` sources, validates the exact registered host and public DNS resolution, bounds redirects/time/bytes/content types, calculates SHA-256, and stores version metadata. It neither parses nor publishes. The seeded sources are pending review, so a default deployment has nothing eligible to fetch.

## Rights and official-source constraints

- Apply India’s Government Open Data License only to datasets explicitly released under it: [data.gov.in policies](https://www.data.gov.in/policies) and [license PDF](https://data.gov.in/sites/default/files/NDSAP_OpenDataLicense.pdf).
- NCS/eMigrate/Passport Seva/Skill India/SWAYAM/NPTEL bulk ingestion remains permission/feed-gated. Passport Seva publishes specific reproduction and hyperlink conditions.
- Apply [MOHRE open-data terms](https://mohre.gov.ae/en/about-us/policies-and-conditions/open-data-policy) only to open-data resources, not the ordinary website.
- Apply [ICP open-data policy](https://icp.gov.ae/en/huge-open-data/open-data-policy/) only to its open-data section; ICP terms prohibit systematic database compilation from ordinary pages without permission.
- Attribution, non-endorsement, excluded logos/images, accuracy disclaimers, and effective dates travel with every licensed record.

## Quality and change control

Each publishable claim must retain authority, canonical URL, source/version IDs, content hash, locator/minimal excerpt where lawful, country/jurisdiction, risk, publication/effective dates, freshness, parser version, license snapshot, reviewer, and next review. A material hash, redirect-domain, terms, authority, or legal change creates a review task and can suspend affected facts.

## Retention and data-subject operations

Production retention periods are **not approved yet**. Before launch, counsel and the privacy owner must set table/bucket/log/backup schedules, legal holds, source-audit retention, deletion propagation, export formats, identity verification, and response SLAs. Current code does not implement a complete account export or erasure workflow; this is a launch blocker.

Backups, replicas, provider logs, and generated artifacts must be included in the schedule. Deletion from an active table must not be described as immediate deletion from all backups unless that behavior is tested and disclosed.
