# Verified-source policy

Last reviewed: 2026-07-15

## Tiers

- **A - primary authority:** legislation, gazette, government department, immigration/labour regulator, embassy/consulate, statutory accreditation or licensing authority, official statistics office.
- **B - official public service:** government employment, career, education, skills, mobility, or occupation-taxonomy service.
- **C - recognized institution:** statutory professional body, recognized university or credentialing body, intergovernmental organization, official employer career page.
- **D - reviewed secondary:** reputable research institute, association, private job platform, provider, employer, or recruiter.
- **E - community/unverified:** blogs, forums, social posts, anonymous advice, unverified agencies, and user content.

Immigration, visa, work-permit, public-fee, employment-law, licensing, and official eligibility claims require Tier A or the relevant Tier B. Lower tiers never override a higher relevant authority. Conflicts remain visible.

## Publication lifecycle

Sources move through `discovered`, terms/security/content review, `approved` or `approved_link_only`, and warning/stale/superseded/blocked/retired states. Facts move through extraction, validation, reviewer approval, publication, and dispute/stale/superseded/rejected states. Machine-extracted high-risk facts cannot auto-publish.

## Collection rules

- Never invent a URL. Resolve it from an approved registry row.
- Prefer official APIs and explicitly licensed downloads.
- Store the minimum excerpt required; track owner, license, attribution, effective date, checksum, parser/embedding version, review identity, and jurisdiction.
- Respect access controls, robots directives, copyright, database rights, rate limits, and terms. An official website is not automatically reusable data.
- Use link-only or metadata-only records when republication is not permitted.
- No unbounded crawling. Targets must be approved URLs, permitted sitemaps/APIs/documents, or reviewed discovery rules.

## Launch source constraints

- India NCS is an official public service, but user/employer-submitted job details are not guaranteed by the portal. Do not label individual jobs government-verified.
- eMigrate/MEA registry and guidance are authoritative links; no public open API/license has been confirmed. Use human-reviewed links/snapshots pending permission.
- Passport Seva requires permission for reproduction and even documents hyperlink conditions; do not scrape or republish.
- Skill India Digital and SWAYAM terms restrict commercial copying/bulk extraction. Keep metadata link-only until a formal feed/content agreement exists. SWAYAM learning may be free while certificates can require a paid exam.
- The public learning directory links to the live official SWAYAM search and Skill India Digital free-course catalog. It does not ingest course metadata, rank courses, or claim that an individual course or certificate is verified by GoAbrooj.
- MOHRE's published open-data policy permits reuse with attribution and without distortion; use only datasets actually published under that policy. Individual offer verification is not inferred from aggregate open data.
- UAE official fraud guidance and exact work-permit pages may support reviewed facts after source-version capture and human approval.

Initial registry candidates are [NCS](https://www.ncs.gov.in/), [MEA emigrant guidance](https://www.mea.gov.in/issues-of-intending-emigrants.htm), [SWAYAM](https://www.swayam.gov.in/about), [MOHRE](https://www.mohre.gov.ae/en/), and the [UAE official portal](https://u.ae/en/information-and-services/visa-and-emirates-id/tips-to-avoid-labour-and-visa-fraud). Their presence in the registry does not itself publish a factual claim.
