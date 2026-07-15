# Incident response

Last reviewed: 2026-07-14  
Status: draft runbook; production contacts and exercises are not configured

## Severity

- **SEV-0:** confirmed cross-user/private-data exposure, credential compromise with active access, destructive database compromise, or widespread fraudulent entitlement/publication.
- **SEV-1:** material privacy/security incident, forged billing state, high-risk false official guidance in production, source/domain compromise, or sustained critical outage.
- **SEV-2:** limited functional/data-quality degradation, stale country pack, provider cost spike, delayed ingestion, or non-critical outage with workaround.
- **SEV-3:** low-impact defect or policy deviation without current user harm.

The incident commander sets severity and may raise it as evidence changes. Legal notification classifications are decided by qualified privacy/legal owners, not code.

## First response

1. Protect people: disable the affected feature/provider/source/country pack; preserve verified existing entitlements when safe.
2. Establish commander, operations, security/privacy, communications, legal, and scribe roles.
3. Record detection time, scope, systems, data classes, jurisdictions, versions, decisions, and evidence locations in an access-controlled case.
4. Contain without destroying evidence. Rotate/revoke exposed credentials at the provider; invalidate sessions/URLs where required.
5. Eradicate the cause, test in a production-like environment, recover gradually, and monitor recurrence.
6. Notify affected users, authorities, providers, or partners only through approved legal/communications decisions and deadlines.

## Incident-specific containment

- **Source/fact error:** set source/facts warning/stale/superseded or suspend the country pack; remove affected recommendations/pages/PDF generation; publish correction with source-version impact.
- **AI leakage/unsafe output:** set `AI_ENABLED=false`, revoke provider key if implicated, preserve minimal request IDs/usage logs, identify model/task/data class, and force deterministic mode.
- **Razorpay/webhook:** pause new checkout, retain raw verified event evidence under approved retention, reconcile provider state, revoke/rotate secrets, and never infer entitlement from browser state.
- **Supabase/RLS/storage:** disable affected route/bucket, rotate secrets, audit roles/policies/logs, test cross-user access, and restore only after negative tests pass.
- **Source-fetch SSRF/domain takeover:** disable refresh/source, inspect DNS/redirect/hash history, block host, rotate internal secret if exposed, and reapprove ownership/terms.

## Evidence and communication

Do not paste secrets, raw personal profiles, documents, or full prompts into tickets/chat. Use redacted IDs and secure evidence storage. Public statements must be factual, dated, approved, and updated; never call an investigation complete before scope and recovery are verified.

## Recovery and learning

Recovery requires health, authorization, integrity, reconciliation, source, and monitoring checks plus an explicit rollback. A blameless post-incident review records timeline, impact, root/contributing causes, control failures, corrective owners/dates, user remediation, and tests added.

## Launch blocker

Before production, configure private security/privacy/support contacts, on-call ownership, access to provider consoles/backups/logs, severity and notification SLAs, an incident system, status communications, and at least one tabletop plus one credential/RLS/source-suspension exercise.
