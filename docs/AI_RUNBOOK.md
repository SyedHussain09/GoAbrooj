# AI and RAG runbook

Last reviewed: 2026-07-15

## Selected low-cost route

- Text: Groq `openai/gpt-oss-20b`, low reasoning effort, maximum 128 output tokens for grounded fact selection and 360 tokens for structured low-risk career coaching.
- Embeddings: NVIDIA `nvidia/llama-nemotron-embed-1b-v2`, 2,048 dimensions, `passage` for indexing and `query` for retrieval.

These choices are pinned configuration, not permanent product claims. Re-review price, lifecycle, license, privacy, retention, and region before any production change.

## Private local setup

1. Open the git-ignored `apps/web/.env.local`. Never put provider keys in `.env.example`, source, chat, screenshots, logs, or a `NEXT_PUBLIC_*` name.
2. Copy the non-secret defaults from `.env.example`.
3. Enter only these two secret values directly in the private file or deployment secret store:
   - `GROQ_API_KEY`
   - `NVIDIA_API_KEY`
4. Use `AI_ENABLED=true`, `AI_PRIMARY_PROVIDER=groq`, `GROQ_ENABLED=true`, and `RAG_ENABLED=true` only in the verification environment. Keep `NVIDIA_ENABLED=false`; that switch controls optional NVIDIA text generation, not the embedding adapter.
5. Preserve the explicit daily USD, global request, per-user request, output-token, input, timeout, retry, task, and sensitive-document limits from `.env.example`.

The application rejects partial enabled configuration. Server startup or build failure is expected if an enabled provider lacks its key, pinned model, base URL, or price policy.

## Verification

Run:

```bash
pnpm integrations:verify:ai
```

The verifier performs one small JSON-only text request and one query embedding. It prints only pass/fail, latency, token counts, and vector dimensions. It never prints credentials or model output. A provider error must remain generic; inspect the provider dashboard by request time rather than logging bodies that may contain submitted data.

Then run:

```bash
pnpm check
pnpm security:boundaries
pnpm security:secrets
pnpm build
```

## Safe rollout order

1. Verify adapters in local/staging with non-personal synthetic input.
2. Have reviewers publish exact-jurisdiction Tier A/B facts and approved source links.
3. Run the bounded passage-indexing worker and confirm content hashes/model IDs match current facts.
4. Evaluate insufficient-evidence, conflicting-source, invented-ID, jurisdiction-mixing, prompt-injection, latency, and budget-exhaustion cases.
5. Complete provider commercial rights, DPA/privacy, region/retention, transfer, model-license, monitoring, deletion, and incident approvals.
6. Enable only the evaluated task in production and watch usage/provider dashboards. Disable `AI_ENABLED` or `RAG_ENABLED` immediately on anomalous spend, leakage, citation failure, or provider-policy change.

Until facts are published and embedded, `/api/ai/answer` intentionally returns insufficient evidence before spending provider budget. The current AI layer is decision support; it must not promise visas, admission, employment, salary, or legal outcomes.

`/api/ai/coach` is the only exposed free-form product surface. It requires an authenticated user and current AI-processing consent, returns a strict summary/actions/assumptions/boundary schema, and routes immigration, work-permit, employment-law, licensing, government-fee, tax, and official-eligibility questions away from the general coach. It must not be treated as country-pack or legal guidance.
