# Production security activation

Last reviewed: 2026-07-15  
Production origin: `https://goabrooj.in`

This sequence deliberately keeps the current environment usable for a test-mode
demonstration while preventing it from being mistaken for an approved production
release. Never paste a credential into chat, a ticket, source code, screenshots,
or this document.

## 1. Rotate every exposed credential

Complete this before placing any secret in Netlify production:

1. Enable MFA on the owner accounts for Supabase, Netlify, Razorpay, the source
   control provider, Groq, NVIDIA, GoDaddy, and the email account.
2. In Supabase, create a new server secret key for the production application,
   update the approved secret store, verify the application, then revoke the key
   that was previously shared. Rotate the database password if it was ever
   copied outside the password manager.
3. Rotate Groq and NVIDIA keys that have appeared outside their provider secret
   controls. Keep them server-only.
4. Keep Razorpay test credentials for preview only. After account activation,
   generate a separate live key pair; never reuse the test key or webhook secret.
5. Create a new high-entropy Razorpay webhook secret that is different from the
   API key secret. Record the rotation date as
   `PRODUCTION_SECRETS_ROTATED_AT=YYYY-MM-DD` only after old credentials are
   revoked and audit logs are reviewed.

The Supabase publishable key and Razorpay key ID are designed to reach browser
code. Their matching secret keys are not.

## 2. Harden Supabase in the dashboard

Use the official [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod):

1. Run Security Advisor and resolve or explicitly document every finding.
2. Confirm RLS remains enabled on every exposed table and all six Storage buckets
   remain private. Do not add public read policies for user documents.
3. Enable SSL enforcement and appropriate database network restrictions.
4. Enable organization MFA enforcement and keep at least one recovery owner.
5. In Authentication, set the Site URL to `https://goabrooj.in` and allow only
   the exact required callback URLs under that origin.
6. Keep email confirmation enabled, use an OTP expiry of one hour or less, review
   Auth rate limits, and configure CAPTCHA/bot protection.
7. Configure custom SMTP from a domain-controlled sender before inviting real
   users. Disable click tracking for authentication links.
8. Configure backups or point-in-time recovery supported by the selected plan,
   then perform and document a restore test.

## 3. Separate Netlify preview and production

Follow Netlify's [security checklist](https://docs.netlify.com/resources/checklists/security-checklist/)
and [environment-variable guidance](https://docs.netlify.com/build/environment-variables/get-started/):

1. Link the repository and use a non-production deploy preview first.
2. Give preview only test Supabase/Razorpay credentials. Never expose production
   secrets to deploy previews or untrusted builds.
3. Enter sensitive variables through Netlify's environment-variable UI, mark
   them as secret where supported, select production context only, and grant the
   minimum Builds/Functions scope required. Do not put values in `netlify.toml`.
4. Set `APP_ENV=production`, `NEXT_PUBLIC_APP_URL=https://goabrooj.in`, and every
   value required by `.env.example` in the production context.
5. Configure deploy-failure, function-error, webhook-failure, and uptime alerts;
   decide who responds and how quickly. Only then set
   `OBSERVABILITY_ENABLED=true`.
6. Add `goabrooj@gmail.com` as a Netlify security/abuse incident contact and
   enable 2FA for every team member.
7. Confirm `/api/health?ready=1` returns HTTP 200 after deployment. A 200 proves
   basic application/Supabase readiness, not payment or backup correctness.

Production deploys run `pnpm build:production`. The build refuses to publish
until the safety gate passes. Deploy previews intentionally keep using `pnpm
build` with test-safe settings.

## 4. Activate Razorpay only after the preview passes

Razorpay documents separate [test and live modes](https://razorpay.com/docspayments/dashboard/test-live-modes/?preferred-country=IN)
and recommends validating [webhooks](https://razorpay.com/docs/payments/dashboard/account-settings/webhooks/)
before live payments:

1. Finish account/KYC activation and create new weekly and monthly plans in live
   mode. Test plan IDs cannot be used in live mode.
2. Generate the live API key pair and store it only in Netlify production.
3. Add the live webhook URL:
   `https://goabrooj.in/api/billing/webhooks/razorpay`.
4. Use a distinct webhook secret and set `goabrooj@gmail.com` as the webhook
   failure alert address.
5. Subscribe only to the events the application validates:
   `subscription.authenticated`, `subscription.activated`,
   `subscription.charged`, `subscription.completed`, `subscription.updated`,
   `subscription.pending`, `subscription.halted`, `subscription.cancelled`,
   `subscription.paused`, and `subscription.resumed`.
6. Run a live low-value controlled transaction, cancellation, webhook retry,
   reconciliation, and entitlement test. Reconcile the provider and database
   before accepting additional customers.
7. Set `RAZORPAY_MODE=live` and `BILLING_RECONCILIATION_ENABLED=true` only after
   those checks pass.

## 5. Record approvals instead of guessing

The production build requires the following values to be `true`. Set one only
after the named owner links dated evidence in `LAUNCH_CHECKLIST.md`:

- `PRODUCTION_COUNTRY_PACKS_APPROVED`
- `PRODUCTION_LEGAL_APPROVED`
- `PRODUCTION_PAYMENTS_APPROVED`
- `PRODUCTION_SECURITY_APPROVED`
- `PRODUCTION_OPERATIONS_APPROVED`
- `PRODUCTION_AI_APPROVED` when AI or RAG is enabled
- `PRODUCTION_UPLOADS_APPROVED` when uploads are enabled
- `PRODUCTION_SOURCE_PIPELINE_APPROVED` when source refresh is enabled

For the first public release, keep `AI_ALLOW_SENSITIVE_DOCUMENTS=false`, avoid
debug logging, and leave any unapproved feature disabled. India and UAE must not
be advertised as supported until their country-pack records move from
`in_validation` to `published` through the reviewed workflow.

## 6. Final release evidence

Before changing DNS or accepting real payments, retain evidence for:

- `pnpm check`, `pnpm security:audit`, the production configuration gate, remote
  database lint, RLS/cross-user tests, and the production build;
- desktop/mobile, keyboard, screen-reader, reduced-motion, link, and Core Web
  Vitals checks on the deploy preview;
- exact Auth email/callback flows, private upload denial, AI budget/no-answer
  behavior, and Razorpay webhook/reconciliation behavior;
- backup restore, incident response, rollback to the previous immutable deploy,
  and responsible owners for support, security, payments, and country data.

Only promote the tested preview and then connect GoDaddy DNS. Keep the prior
Netlify deploy available for immediate rollback. Add HSTS `includeSubDomains`
and `preload` only after the apex domain, `www`, and every intended subdomain
have valid HTTPS and the irreversible preload decision is approved.
