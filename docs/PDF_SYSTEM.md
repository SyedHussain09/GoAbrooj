# PDF system

Last reviewed: 2026-07-14  
Current state: document-model contract only

`packages/pdf` defines a deterministic `PdfDocumentModel` with document ID, version, generation time, source-data version, display name, A4/Letter page size, ordered sections, and an independent-platform disclaimer. Blocks can be paragraphs, lists, timelines, or sources. Validation requires at least one section, a source appendix, and the independent-platform disclaimer.

There is no PDF renderer, template asset, font bundling, pagination, signing, job route, Storage writer, signed-download route, or visual regression test in the repository. The private `generated-pdfs` bucket and `PDF_SIGNING_SECRET` placeholder do not make generation operational.

## Required document contract

Every generated planning document should include:

- user-visible title, document/version ID, generated-at time, and exact source-data snapshot;
- selected goal and jurisdiction, assumptions, unknowns, limitations, and last-checked/effective dates;
- recommendation fit/gaps/hard constraints and roadmap dependency ranges without outcome guarantees;
- claim-level numbered source appendix with authority, official URL, jurisdiction, version, and freshness;
- clear independent-platform, non-government, non-legal-advice, and verify-before-acting language;
- accessibility metadata, selectable text, meaningful reading order, page numbers, and non-color-only status cues.

Do not include hidden reasoning, secrets, provider prompts, internal risk rules, unsupported official logos, full copyrighted source text, passport/ID data, or a public Storage URL.

## Intended secure flow

Authorize owner -> validate a versioned immutable input snapshot -> render in a bounded worker -> verify pages/content -> write to a random owner-prefixed private path -> persist artifact metadata/checksum -> issue a short-lived signed URL -> audit access/deletion.

Generation must be idempotent for the same approved input/version. Source drift creates a new document version; it never silently rewrites an old file.

## Verification gate

Before launch, render representative short/long/multilingual documents; inspect every page for overflow, orphan headings, broken links, missing glyphs, truncated sources, contrast, reading order, file size, malicious content, and deterministic output. Test cross-user denial, expired links, deletion, retries, duplicate jobs, source supersession, and disclaimer/source validation.
