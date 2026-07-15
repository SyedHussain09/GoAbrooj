# GoAbrooj model registry

Only evaluated model artifacts produced from approved, versioned sources belong here. No model is currently promoted for production.

The first implemented candidate is a deterministic TF-IDF occupation/skill retriever in `packages/ml`. It is real training and inference code, but its promotion gate requires at least 1,000 provenance-complete occupation records, 500 evaluation queries, full source coverage, and recall@5 of at least 0.80. Test fixtures are explicitly excluded from production artifacts.

An artifact must include its dataset hash, source-version IDs, training timestamp, evaluation report, limitations, and approval record. Runtime code must fail closed when an approved artifact is absent.
