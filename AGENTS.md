# GoAbrooj repository instructions

These rules apply to every file in this repository.

## Safety and truth

- Never use, reveal, print, commit, or request secrets. Use placeholder environment names only.
- Read `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/SOURCE_POLICY.md`, and `docs/ROADMAP.md` before changing the system.
- Run relevant tests before and after changes. Leave build, lint, typecheck, and tests green.
- Preserve deny-by-default PostgreSQL Row Level Security. Never use a privileged Supabase client in browser code.
- Do not auto-publish machine-extracted official facts. High-risk facts require reviewer approval.
- Add traceable citations for immigration, work-permit, public-fee, employment-law, licensing, and official-eligibility guidance.
- Keep every jurisdiction separate. Europe and the Gulf are not single legal systems.
- Do not generate or guess official URLs. URLs must come from the approved source registry.
- Do not use an AI provider or model unless it is enabled and allowlisted by server policy.
- Never store hidden reasoning. Store structured decisions, evidence, concise explanations, and tool results only.

## Engineering workflow

1. Inspect the current working tree and preserve unrelated user changes.
2. Check the roadmap phase and acceptance criteria.
3. Make a small, cohesive change with tests.
4. Add or update database migrations rather than changing hosted schema manually.
5. Update documentation, generated types, and operational runbooks when behavior changes.
6. Report commands, tests, security checks, limitations, and the exact next phase.

## Required boundaries

- Client Components cannot import server-only configuration, database admin clients, AI adapters, payment secrets, or ingestion workers.
- UI state never grants entitlements. Verified database and webhook state is authoritative.
- AI output cannot execute a tool or write data without schema validation, authorization, and deterministic policy checks.
- Source parsers create draft versions and facts; only the publication workflow can expose reviewed facts.
- User documents and generated PDFs stay in private owner-scoped Storage buckets.

## Local commands

- Install: `pnpm install --frozen-lockfile` (after a lockfile exists)
- Full check: `pnpm check`
- Unit tests: `pnpm test:unit`
- Database tests: `pnpm db:test` (requires local Supabase)
- Secret scan: `pnpm security:secrets` (requires Gitleaks)

If a required external service is unavailable, keep its adapter disabled, test the contract locally, document setup, and never fake a successful integration.
