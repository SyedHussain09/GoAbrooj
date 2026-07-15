# SEO plan

Last reviewed: 2026-07-15

SEO may expose only reviewed public content. It must never turn draft country research, private profiles, generated recommendations, or machine-written legal guidance into indexable pages.

## Current foundation

- Root metadata sets a configurable canonical origin, descriptive title template, description, robots directives, Google verification hook, Open Graph fields, Twitter card, manifest, and stable logo icons.
- `robots.ts` disallows `/app/`, `/admin/`, and `/api/`; Netlify also sends `X-Robots-Tag: noindex` for app/admin paths.
- The sitemap lists reviewed public pages, including the career and abroad guidance hub and contact page, with a fixed reviewed date and the organization logo on the home entry.
- Public content pages have explicit canonicals; app/auth/privacy/terms areas use noindex metadata where defined.
- Home-only `WebSite` and `Organization` JSON-LD establish the preferred site name and crawlable 512-pixel logo. Contact has accurate `ContactPage` data. The shared 1200-by-630 social image uses the supplied brand identity.
- Public routes have responsive WCAG/overflow coverage. Search Console ownership, live indexing, field Core Web Vitals, analytics, redirect evidence, country landing pages, and production crawl evidence remain deployment gates.

## Publication rules

- A country/route page is indexable only when the country pack is `published` and every displayed high-risk claim is current, approved, and cited.
- Page title and structured data must identify the exact country/route; never target “all Gulf,” “Europe visa,” or similar mixed-law pages.
- Programmatic pages require distinct reviewed user value, canonical identity, freshness owner, and suspension behavior. No thin combinations.
- Official names may be referenced factually, but metadata must not imply government affiliation, endorsement, verified jobs, or guaranteed outcomes.
- Fees, timelines, eligibility, shortages, and legal procedures show applicable/effective dates and source links. Stale pages are updated, noindexed, or removed with a deliberate status/redirect decision.

## Planned technical work

1. Define information architecture and one published country-pack template.
2. Validate the current logo, favicon, site-name, Organization, and ContactPage identity against the deployed production HTML and Google's testing tools.
3. Generate sitemap dates from reviewed publication data, exclude gated/stale/private pages, and split at scale.
4. Add Breadcrumb structured data only where a visible, matching hierarchy exists. Add hreflang only after equivalent human-reviewed localized pages exist.
5. Test status codes, canonicals, noindex, robots, sitemap membership, structured data, link integrity, accessibility, and Core Web Vitals in CI.
6. Complete `GOOGLE_SEARCH_CONSOLE_SETUP.md`, then configure privacy-approved first-party measurement, alerting, and a content change/rollback log.

## Quality measures

Track indexed reviewed pages, valid citations, stale/suspended page removal time, crawl errors, canonical conflicts, Core Web Vitals, accessible conversions, and user corrections. Rankings and traffic do not override source safety or country-pack gates.
