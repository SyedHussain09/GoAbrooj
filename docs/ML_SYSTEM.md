# Machine-learning system

Last reviewed: 2026-07-14  
Current state: deterministic ranker and trainable TF-IDF candidate; no production artifact

## Current baseline

`packages/recommendations` implements `career-fit-v1`, a hand-weighted scorer with provisional weights dated 2026-07-14. It clamps twelve feature values to `[0,1]`, applies signed weights, fails candidates with any hard-constraint failure to a zero score, records feature contributions, and can rerank eligible results for career-family diversity.

Features are skill alignment, transferable-skill alignment, interest alignment, education alignment, experience alignment, language readiness, time feasibility, budget feasibility, evidence quality, data freshness, skill-gap size, and pathway risk.

This code does not calculate those features from production data, train weights, estimate a probability, or establish recommendation quality. Its score is an explainable ranking heuristic and must not be marketed as accuracy, eligibility, salary, or success likelihood.

`packages/ml` now implements deterministic TF-IDF training and cosine-similarity retrieval for provenance-complete occupation/skill records. The artifact records training time, canonical dataset hash, source-version IDs, document/vocabulary counts, vectors, and matched-term contributions. Evaluation reports top-1 retrieval, recall@5, and source coverage. Promotion is blocked unless there are at least 1,000 verified occupation records, 500 evaluation queries, recall@5 of at least 0.80, and complete source provenance.

The current tests use only two explicitly marked fixtures and prove that fixture-sized promotion is rejected. No approved real dataset or promoted artifact exists, so this candidate is not serving users and its fixture metrics are not product quality evidence.

## Required serving contract

A recommendation run must preserve user/goal snapshot, exact jurisdiction, candidate taxonomy version, hard constraints, feature definition/version, normalization, weight or artifact version, rank/score, feature contributions, evidence fact IDs, explanation, run status, and timestamp. Missing material evidence yields `insufficient_evidence` rather than imputation disguised as fact.

No protected characteristic, sensitive free text, destination stereotype, paid placement, or inferred visa eligibility may enter the model without explicit lawful/product review. Citizenship or location may be used only where a competent rule genuinely requires jurisdiction, outside a learned proxy.

## Future learned-model lifecycle

1. Define a narrow decision and harms; approve lawful labels and consent.
2. Build immutable, documented train/validation/test snapshots with provenance and leakage checks.
3. Generate deterministic versioned features; audit missingness and proxies.
4. Compare the learned candidate against the simple baseline using `EVALUATION.md`.
5. Produce an artifact manifest with code/data/features/hyperparameters/metrics/subgroups/limitations/signatures.
6. Independent reviewer approves shadow use; observe without affecting users.
7. Promote through a controlled registry only after product, safety, privacy, and country-pack gates pass.
8. Monitor drift, missingness, outcomes, complaints, subgroup behavior, cost/latency, and source freshness; roll back on threshold breach.

Training belongs in an offline controlled environment, not Netlify request or function runtimes. `ml/README.md` and `ml/datasets/README.md` define a registry/staging policy, but no raw dataset or model artifact is committed.

## Explainability

User explanations should distinguish matching evidence, missing/unknown evidence, hard constraints, practical feasibility, and source uncertainty. Feature contributions are diagnostics, not causal explanations. Do not expose internal security rules, hidden reasoning, or unsupported counterfactual promises.

## Promotion blockers

There is no approved real dataset, promoted artifact, artifact signature, experiment tracker, production training job, independent holdout set, subgroup evaluation, drift monitor, or serving integration. The code-level TF-IDF promotion thresholds are necessary but not sufficient product approval. A user-facing learned/retrieval model cannot be described as operational until the full lifecycle is reproducible and approved.
