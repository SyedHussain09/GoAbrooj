# GitHub to Netlify quick start

Last reviewed: 2026-07-15

This is the fastest safe path for a working Netlify preview. Keep all values in
GitHub, Netlify, Supabase, Razorpay, Groq, or NVIDIA controls. Never commit an
environment file or paste a secret into source, chat, screenshots, or logs.

## 1. Push the repository to GitHub

Create a private empty GitHub repository, then run these commands from the
GoAbrooj repository. Replace only the GitHub URL.

```powershell
git check-ignore apps/web/.env.local
git add .
git status --short
git commit -m "Prepare GoAbrooj Netlify preview"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
```

`git check-ignore` must print `apps/web/.env.local`. In the staged file list,
the only environment template allowed is `.env.example`. Run
`pnpm security:secrets` before pushing.

## 2. Import into Netlify

1. Select **Add new project**, **Import an existing project**, then GitHub.
2. Choose the private repository.
3. Keep the base directory empty because this is a monorepo rooted at the
   repository.
4. Netlify reads `netlify.toml`. Do not replace its build or publish settings.
5. The configured Node runtime is 24.18.0 and Next.js skew protection is on.

The `main` production context intentionally runs `pnpm build:production`. It
will refuse a live release until the production approvals and live Razorpay
configuration are complete. A blocked first `main` build still links the
Netlify project to GitHub.

For an immediate demonstration, enable branch deploys for a branch named
`preview`, set the preview variables below for **Branch deploys** and **Deploy
Previews** only, then push the branch:

```powershell
git switch -c preview
git push -u origin preview
```

Use the resulting `preview--YOUR_SITE.netlify.app` URL. Preview mode emits
`noindex, nofollow` metadata and a disallow-all robots policy so Google does not
index the temporary hostname.

## 3. Variables for the working preview

Set these non-secret values for **Branch deploys** and **Deploy Previews**:

```text
APP_ENV=preview
NEXT_PUBLIC_APP_NAME=GoAbrooj
NEXT_PUBLIC_APP_URL=https://preview--YOUR_SITE.netlify.app
APP_DEFAULT_COUNTRY=IN
APP_DEFAULT_CURRENCY=INR
BUDGET_MODE=free
GOOGLE_OAUTH_ENABLED=false
SOURCE_REFRESH_ENABLED=false
RAG_ENABLED=false
OBSERVABILITY_ENABLED=false
LOG_LEVEL=info
MAX_UPLOAD_BYTES=10485760
UPLOADS_ENABLED=true
```

Add these Supabase values. The publishable values may reach the browser; the
secret key must be marked sensitive and server-side:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
```

Add these values for the Career Desk:

```text
AI_ENABLED=true
AI_PRIMARY_PROVIDER=groq
AI_FALLBACK_PROVIDERS=
AI_DAILY_BUDGET_USD=1
AI_DAILY_REQUEST_LIMIT=100
AI_USER_DAILY_REQUEST_LIMIT=20
AI_DAILY_OUTPUT_TOKEN_LIMIT=50000
AI_DEFAULT_TIMEOUT_MS=12000
AI_MAX_RETRIES=1
AI_MAX_INPUT_CHARACTERS=12000
AI_MAX_OUTPUT_TOKENS=512
AI_ALLOWED_TASKS=classify,extract,answer,roadmap,embedding,rerank
AI_ALLOW_SENSITIVE_DOCUMENTS=false
GROQ_ENABLED=true
GROQ_API_KEY
GROQ_BASE_URL=https://api.groq.com/openai/v1
GROQ_PRIMARY_MODEL=openai/gpt-oss-20b
GROQ_FAST_MODEL=openai/gpt-oss-20b
GROQ_INPUT_USD_PER_MILLION=0.075
GROQ_OUTPUT_USD_PER_MILLION=0.30
```

NVIDIA is optional while `RAG_ENABLED=false`. To preserve the verified
embedding configuration, add:

```text
NVIDIA_ENABLED=false
NVIDIA_API_KEY
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_EMBEDDING_MODEL=nvidia/llama-nemotron-embed-1b-v2
NVIDIA_EMBEDDING_DIMENSIONS=2048
NVIDIA_EMBEDDING_MAX_BATCH_SIZE=16
```

Add the existing Razorpay **test-mode** values for preview only:

```text
RAZORPAY_MODE=test
NEXT_PUBLIC_RAZORPAY_KEY_ID
RAZORPAY_KEY_SECRET
RAZORPAY_WEBHOOK_SECRET
RAZORPAY_WEEKLY_PLAN_ID
RAZORPAY_MONTHLY_PLAN_ID
RAZORPAY_WEEKLY_TOTAL_COUNT
RAZORPAY_MONTHLY_TOTAL_COUNT
RAZORPAY_API_TIMEOUT_MS=10000
BILLING_RECONCILIATION_ENABLED=false
TRIAL_DURATION_DAYS=3
TRIAL_REQUIRES_MANDATE=false
```

Do not set `RAZORPAY_PREVIOUS_WEBHOOK_SECRET` unless a documented webhook-secret
rotation is currently in progress. Do not add `SUPABASE_DB_URL` to Netlify; the
running website does not need direct database-password access.

## 4. Provider callback URLs

After Netlify gives the preview URL:

- Supabase **Authentication > URL Configuration**: add
  `https://preview--YOUR_SITE.netlify.app/auth/callback` to the redirect allow
  list. Keep the current localhost callback only for local development.
- Razorpay test-mode webhook URL:
  `https://preview--YOUR_SITE.netlify.app/api/billing/webhooks/razorpay`.
- Use the same test webhook secret in Razorpay and the Netlify
  `RAZORPAY_WEBHOOK_SECRET` variable.

The supported Razorpay webhook events are listed in
`docs/PRODUCTION_SECURITY_ACTIVATION.md`.

## 5. Production-only credentials and approvals

Before connecting `goabrooj.in` or accepting money, replace preview values with
production-context values and run the protected production build. At minimum,
production requires:

```text
APP_ENV=production
NEXT_PUBLIC_APP_URL=https://goabrooj.in
APP_DEFAULT_CURRENCY=INR
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
RAZORPAY_MODE=live
NEXT_PUBLIC_RAZORPAY_KEY_ID
RAZORPAY_KEY_SECRET
RAZORPAY_WEBHOOK_SECRET
RAZORPAY_WEEKLY_PLAN_ID
RAZORPAY_MONTHLY_PLAN_ID
RAZORPAY_WEEKLY_TOTAL_COUNT
RAZORPAY_MONTHLY_TOTAL_COUNT
BILLING_RECONCILIATION_ENABLED=true
OBSERVABILITY_ENABLED=true
SENTRY_DSN
PRODUCTION_SECRETS_ROTATED_AT=YYYY-MM-DD
PRODUCTION_COUNTRY_PACKS_APPROVED=true
PRODUCTION_LEGAL_APPROVED=true
PRODUCTION_PAYMENTS_APPROVED=true
PRODUCTION_SECURITY_APPROVED=true
PRODUCTION_OPERATIONS_APPROVED=true
```

The Razorpay key must begin with `rzp_live_`, live plan IDs must be created in
live mode, and every secret previously disclosed must be rotated first. Set an
approval flag only after its owner records dated evidence. AI, uploads, and the
source pipeline each have a separate approval flag when enabled.

## 6. Final checks

For preview, open:

- `/api/health?ready=1`
- `/auth/sign-in`
- `/app/onboarding`
- `/app/roadmap`
- `/app/assistant`
- `/pricing`

For production, also set the Supabase Site URL to `https://goabrooj.in`, add
`https://goabrooj.in/auth/callback`, configure custom SMTP, add the live
Razorpay webhook, pass `pnpm build:production`, and only then connect GoDaddy
DNS.
