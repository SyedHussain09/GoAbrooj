# GitHub to Netlify quick start

Last reviewed: 2026-07-15

This is the simplest safe route for the prelaunch demonstration. The `main`
branch may use `APP_ENV=preview` with Razorpay test credentials. The same build
automatically applies the stricter production gate when `APP_ENV=production`.
Do not connect `goabrooj.in` or accept real payments during this preview stage.

## 1. Push `main` to GitHub

Run these commands from `D:\GoAbrooj`:

```powershell
git config --global --add safe.directory D:/GoAbrooj
git check-ignore apps/web/.env.local
git add .
git status --short
git commit -m "Prepare GoAbrooj Netlify preview"
git branch -M main
git remote get-url origin
git push -u origin main
```

`git check-ignore` must print `apps/web/.env.local`. If `origin` is missing, run
`git remote add origin https://github.com/SyedHussain09/GoAbrooj.git` once. If it
is wrong, run `git remote set-url origin https://github.com/SyedHussain09/GoAbrooj.git`.

## 2. Import `main` into Netlify

1. Select **Add new project**, **Import an existing project**, then **GitHub**.
2. Choose **SyedHussain09/GoAbrooj** and keep the production branch as `main`.
3. Keep the base directory empty.
4. Do not replace the build command or publish directory. Netlify reads them
   from `netlify.toml`.
5. Open **Site configuration > Environment variables** and add the variables
   below for the production deploy context. They are preview values even though
   Netlify calls the main branch its production context.

## 3. Add preview variables

Enter these safe, non-secret values directly:

```text
APP_ENV=preview
NEXT_PUBLIC_APP_NAME=GoAbrooj
NEXT_PUBLIC_APP_URL=https://YOUR-SITE-NAME.netlify.app
APP_DEFAULT_COUNTRY=IN
APP_DEFAULT_CURRENCY=INR
BUDGET_MODE=free
LOG_LEVEL=info
SUPABASE_HEALTH_TIMEOUT_MS=3000
GOOGLE_OAUTH_ENABLED=false
AI_ENABLED=true
AI_PRIMARY_PROVIDER=groq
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
GROQ_BASE_URL=https://api.groq.com/openai/v1
GROQ_PRIMARY_MODEL=openai/gpt-oss-20b
GROQ_FAST_MODEL=openai/gpt-oss-20b
GROQ_INPUT_USD_PER_MILLION=0.075
GROQ_OUTPUT_USD_PER_MILLION=0.30
NVIDIA_ENABLED=false
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_EMBEDDING_MODEL=nvidia/llama-nemotron-embed-1b-v2
NVIDIA_EMBEDDING_DIMENSIONS=2048
NVIDIA_EMBEDDING_MAX_BATCH_SIZE=16
RAG_ENABLED=false
RAG_TOP_K=8
RAG_RERANK_TOP_K=4
RAZORPAY_MODE=test
RAZORPAY_API_TIMEOUT_MS=10000
BILLING_RECONCILIATION_ENABLED=false
BILLING_RECONCILIATION_BATCH_SIZE=20
BILLING_RECONCILIATION_STALE_MINUTES=360
TRIAL_DURATION_DAYS=0
TRIAL_REQUIRES_MANDATE=false
UPLOADS_ENABLED=true
MAX_UPLOAD_BYTES=10485760
SOURCE_REFRESH_ENABLED=false
COUPON_HUSSAINAROOJ_ENABLED=false
TURNSTILE_ENABLED=false
OBSERVABILITY_ENABLED=false
EMAIL_PROVIDER=disabled
```

Replace `YOUR-SITE-NAME` with the name Netlify gives the site.

Copy the values for these private variables one by one from the git-ignored
`apps/web/.env.local` file into Netlify. Mark secret values as sensitive. Never
copy them into GitHub, source files, screenshots, or chat.

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
GROQ_API_KEY
NEXT_PUBLIC_RAZORPAY_KEY_ID
RAZORPAY_KEY_SECRET
RAZORPAY_WEBHOOK_SECRET
RAZORPAY_WEEKLY_PLAN_ID
RAZORPAY_MONTHLY_PLAN_ID
RAZORPAY_WEEKLY_TOTAL_COUNT
RAZORPAY_MONTHLY_TOTAL_COUNT
```

`NVIDIA_API_KEY` is optional while NVIDIA and RAG are disabled. Do not add
`SUPABASE_DB_URL` to Netlify. Do not add a previous Razorpay webhook secret
unless a documented rotation is in progress.

## 4. Deploy and add callback URLs

Trigger **Deploy site**. After the deployment succeeds, configure:

- Supabase **Authentication > URL Configuration > Redirect URLs**:
  `https://YOUR-SITE-NAME.netlify.app/auth/callback`
- Razorpay **test-mode** webhook:
  `https://YOUR-SITE-NAME.netlify.app/api/billing/webhooks/razorpay`

Use the same webhook secret in Razorpay and Netlify, then trigger one more
Netlify deployment.

## 5. Check the preview

Open these pages on the Netlify URL:

- `/api/health?ready=1`
- `/auth/sign-in`
- `/app/onboarding`
- `/app/roadmap`
- `/app/assistant`
- `/pricing`

Preview mode deliberately emits `noindex, nofollow` metadata and a disallow-all
robots policy. This keeps the temporary Netlify hostname out of search results.

## 6. Go live later

Going live is a separate change: rotate every disclosed credential, use live
Razorpay keys and live plan IDs, configure SMTP and monitoring, complete the
named legal/security/payment approvals, change `APP_ENV` to `production`, set
`NEXT_PUBLIC_APP_URL=https://goabrooj.in`, and then connect DNS. The production
configuration gate will refuse the release until those controls are present.
