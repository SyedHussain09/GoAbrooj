# AI provider policy

Last reviewed: 2026-07-15

## Repository defaults

`AI_ENABLED=false` and `RAG_ENABLED=false` in checked-in defaults. The only supported providers are Groq `openai/gpt-oss-20b` for low-cost text selection and NVIDIA `nvidia/llama-nemotron-embed-1b-v2` for 2,048-dimensional retrieval embeddings. OpenRouter and Gemini configuration, routing, credentials, and database-provider values have been removed. Exact models remain server-side allowlists.

Real OpenAI-compatible text and NVIDIA embedding adapters now exist. They are not considered operational until credentials are placed in an approved secret store and `pnpm integrations:verify:ai` succeeds in that environment. No provider key belongs in source, chat, logs, or a `NEXT_PUBLIC_*` variable.

Provider selection must consider task capability, model license, region, retention/training policy, zero-data-retention availability, user consent, data class, latency, health, and budget. Price alone is insufficient.

## Provider decisions

### NVIDIA

- Hosted API Catalog exposes APIs at `https://integrate.api.nvidia.com/v1`: [NVIDIA API reference](https://docs.api.nvidia.com/nim/reference/llm-apis).
- The pinned multilingual embedding model is `nvidia/llama-nemotron-embed-1b-v2`; it is a 1B encoder with an 8,192-token maximum and configurable 384-2,048 dimensions. GoAbrooj pins 2,048; indexing uses `input_type=passage` and retrieval uses `input_type=query`: [official model reference](https://docs.api.nvidia.com/nim/reference/nvidia-llama-nemotron-embed-1b-v2).
- The previously configured `nvidia/llama-3.2-nv-embedqa-1b-v2` returned HTTP 410 and was absent from this account's live model catalogue on 2026-07-15, so it is no longer allowlisted even though older API documentation remains online.
- **Production gate:** [NVIDIA API Trial Terms](https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf) limit trial/free access to internal evaluation/testing. Production requires appropriate commercial rights; trial services must not receive confidential, sensitive, personal, payment, or health data. Each model/entity license also needs review.

### Groq

- OpenAI-compatible base: `https://api.groq.com/openai/v1`: [compatibility notes](https://console.groq.com/docs/openai).
- The pinned low-cost text model is `openai/gpt-oss-20b`. Its reviewed public price is USD 0.075 per million input tokens and USD 0.30 per million output tokens: [model page](https://console.groq.com/docs/model/openai/gpt-oss-20b).
- Do not configure `llama-3.1-8b-instant`; Groq currently schedules it for shutdown on 2026-08-16: [deprecations](https://console.groq.com/docs/deprecations).
- Adapter must remove unsupported fields and enforce `n=1`; rate limits are organization/model/plan-specific: [rate limits](https://console.groq.com/docs/rate-limits).
- [Data documentation](https://console.groq.com/docs/your-data) describes default prompt/output handling, exception logs, batch retention, ZDR, and US storage. Production requires DPA, transfer, model-license, retention/ZDR, and feature compatibility review.

## Required adapter contract

The implemented adapters pin base URL/model, send only supported fields, enforce `n=1`, disable tools and streaming, bound inputs/outputs, abort on timeout, retry only safe transient failures, validate response schemas and sizes, account for tokens/latency/estimated text cost, redact provider bodies, and have contract tests. They never silently route a sensitive task to a weaker privacy policy.

## Fallback and logging

Fallback is explicit and can only use an enabled provider and allowlisted model that satisfies the original privacy/capability policy. If none qualifies, return deterministic degraded behavior. The database records request ID, user, task, provider/model, token counts, latency, outcome, policy version, and estimated text cost without secrets or prompt content.

## Human gates

Before production: execute commercial terms/DPA, approve each model license and region, configure scoped service credentials, verify retention/training/ZDR behavior, run the task evaluation and red team, set budgets, implement monitoring/deletion procedures, and document outage/rollback ownership.
