# Contributing to GoAbrooj

GoAbrooj is a safety-sensitive prelaunch system. A change is complete only when its user claim, jurisdiction, authorization boundary, tests, and operational consequence agree.

## Before changing code

1. Read `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/SOURCE_POLICY.md`, and `docs/ROADMAP.md`.
2. Inspect the working tree and preserve unrelated changes.
3. State the smallest acceptance criterion and the affected jurisdiction.
4. Never request, print, commit, or copy a real credential. Use environment-variable names and placeholders only.

## Required boundaries

- Client Components cannot import server-only configuration, privileged Supabase clients, provider adapters, payment secrets, or ingestion workers.
- User identity comes from verified Supabase claims and `auth.uid()`, never a browser-supplied user ID.
- Use migrations for schema changes. Keep RLS enabled and add cross-user denial tests.
- UI state never grants a trial, subscription, role, or entitlement.
- AI and machine extraction create structured candidates only. They cannot publish high-risk facts, execute arbitrary tools, or invent URLs.
- Each country and subnational legal regime is modeled separately. Do not use “Europe,” “Gulf,” or “Schengen” as a substitute for competent authorities.
- Source collection must follow the registry mode and license. `link_only` means no body ingestion.

## Source changes

For every new source record document the authority, canonical HTTPS URL, country, jurisdiction, tier, content category, collection mode, license/terms review, attribution, review owner, and refresh rule. An official domain is not an open-data license.

High-risk immigration, employment-law, public-fee, licensing, eligibility, and recognition claims require a current Tier A source or the responsible Tier B public service, an exact source version, and human approval.

## Testing

Run the smallest relevant test first, then the full repository check for code changes:

```bash
pnpm test:unit
pnpm security:boundaries
pnpm check
```

For database changes also run local migrations, regenerate types, and execute:

```bash
pnpm db:lint
pnpm db:test
pnpm db:types
```

Report tools that could not run. Do not replace missing provider, browser, Supabase, or Gitleaks execution with a success claim.

## Pull-request notes

Include the problem, scope, security/privacy impact, country/source impact, migrations, test commands and results, degraded behavior, rollback, and remaining external gates. Update `docs/CHANGELOG.md` for user-visible or operational changes.

## Security reports

Do not open a public issue containing personal data, secrets, or exploit details. Follow `SECURITY.md` and use the production private security contact once it is configured.
