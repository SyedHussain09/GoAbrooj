# Security policy

GoAbrooj handles career profiles, mobility plans, private documents, and billing state. Security reports should be sent through the private security contact configured on the production site, not filed as public issues when they contain exploit details or personal data.

## Credential handling

Treat every credential previously shared in chat, email, logs, or screenshots as compromised. Rotate it at the provider, revoke old tokens, inspect audit logs, and set replacements only through scoped provider or Netlify environment controls. Do not paste secrets into support conversations or commit them to this repository.

Only `NEXT_PUBLIC_*` variables are eligible for browser inclusion. Supabase secret keys, database URLs, AI keys, Razorpay secrets, encryption keys, coupon matching keys, and internal job secrets are server-only.

## Supported reports

Please include the affected URL or component, reproducible steps, impact, and a safe proof of concept. Do not access another person's data, disrupt service, or retain downloaded data. Production readiness requires a staffed disclosure mailbox and response SLA before public launch.

## Design baseline

- Deny-by-default RLS and owner-scoped private Storage.
- Server-side authorization on every privileged action.
- Raw-body Razorpay webhook verification and idempotent processing.
- SSRF-resistant approved-source fetching.
- Schema-validated AI outputs and evidence/citation validation.
- Redacted structured logs and audited administrative changes.

See `docs/THREAT_MODEL.md`, `docs/INCIDENT_RESPONSE.md`, and `docs/PRIVACY_ARCHITECTURE.md`.
