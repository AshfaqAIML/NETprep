# 23 — GATE CS & IT Complete Question Bank (Prompt 11)

## Objective

Build a comprehensive, syllabus-aligned original question bank for GATE 2027
Computer Science and Information Technology (CS), covering General Aptitude,
Engineering Mathematics and the ten subject clusters of the official
syllabus, with executable answer verification, editorial workflow approval,
and full-length deliverability of the official 65-question / 100-mark paper
through the CBT engine — without borrowing UGC practice content.

> **Environment note.** This prompt was executed after a third sandbox
> recycle on 2026-12-14 that wiped the working tree. The repository was
> restored from GitHub (c756159 — all prompts 1–10 plus the Practice Test
> work were intact on `main`), the PostgreSQL 17.5 data directory in the
> dbtest-harness survived (permissions and empty runtime directories were
> repaired and the server restarted), and every earlier gate re-ran green
> before authoring began. GATE historical papers carry reuse restrictions,
> so this bank is entirely original practice material.

## Provenance and rights

GATE papers and answer keys are published by IIT Madras under terms that do
not permit verbatim reuse in third-party products. This bank therefore
contains **zero actual previous-year questions**: every row is authored for
NETPrep, marked `sourceType: practice` with source
`NETPrep GATE-CS original practice bank`, `isPYQ: false`, and a per-question
provenance statement. The validator enforces this: any text claiming to be
a past examination question fails validation, and the DB verification suite
re-checks the discipline on stored rows.

## What was built

### 1. The original bank: 120 authored questions across 11 areas

| Area | Official component | Authored | MCQ | MSQ | NAT | Evidence |
|---|---|---|---|---|---|---|
| GA — General Aptitude | General Aptitude (15 marks) | 20 | 20 | 0 | 0 | 12 |
| EM — Engineering Mathematics | Engineering Mathematics (13 marks) | 20 | 16 | 2 | 2 | 15 |
| DL — Digital Logic | CS subject | 8 | 5 | 2 | 1 | 6 |
| COA — Computer Organization & Architecture | CS subject | 8 | 6 | 1 | 1 | 4 |
| PDS — Programming & Data Structures | CS subject | 10 | 6 | 2 | 2 | 7 |
| ALG — Algorithms | CS subject | 10 | 6 | 2 | 2 | 5 |
| TOC — Theory of Computation | CS subject | 8 | 6 | 1 | 1 | 3 |
| CD — Compiler Design | CS subject | 6 | 5 | 1 | 0 | 1 |
| OS — Operating Systems | CS subject | 10 | 6 | 2 | 2 | 2 |
| DB — Databases | CS subject | 10 | 6 | 2 | 2 | 4 |
| CN — Computer Networks | CS subject | 10 | 6 | 1 | 3 | 4 |
| **Total** | | **120** | **88** | **16** | **16** | **63** |

The response mix mirrors the official GATE format rules: GA is MCQ-only
(5×1 + 5×2 as the official pattern fixes), while the subject components mix
MCQ with multiple-select (MSQ, exact-match, no partial marks) and
numeric-answer (NAT) questions. Every computed answer — determinants,
recurrences, scheduling traces, subnet masks, DFAs, MST weights, SQL
results — carries a verification object that the harness re-executes
(38 math, 11 code, 5 boolean, 3 sql, 3 graph, 3 dfa objects); the
validator caught and forced correction of two genuinely wrong authored
answers during the build (a recurrence total and a recursive-call count),
which is the evidence pipeline working as designed.

Quality gates per area, enforced by `scripts/validate-gate-cs-bank.ts`:
code ranges and manifest agreement; gateSection/paper/subject/unit mapping;
marks ∈ {1, 2}; response-type ↔ answer-key consistency (sorted 2–4 letter
sets for MSQ, finite keys with tolerance/precision for NAT, blank option
columns for NAT); ≥ 3 topics and ≥ 4 subtopics; ≥ 3 cognitive skills; ≥ 2
presentation types; difficulty floors (≥ 15% per band); balanced answer
letters; mandatory evidence for calculation/code/SQL/automata/graph/circuit
tags; and provenance discipline.

### 2. Shared, bank-generic verification harness (roadmap 2b)

Prompt 11 reused and extended the editorial harness
(`src/lib/qbank/verification.ts`) instead of duplicating the CLI logic:

- NAT questions may keep blank option columns (GATE value-box format) —
  options are rejected if any text is present;
- GATE-authored rows map their syllabus through the official `gateSection`
  tag, so paper I/II rows with a valid section no longer require a UGC
  unit code (UGC rows keep their requirement unchanged);
- the new CLI validator (`scripts/validate-gate-cs-bank.ts`) runs the same
  executable harness for in-process kinds, executes authored code snippets
  in a subprocess (never in an HTTP route), and ties verified results to
  the correct option for MCQ and to correct-option sets for MSQ.

### 3. Audited import and publication

- `scripts/import-gate-cs-bank.ts` stages all 120 questions in `review`
  status, resolves editorial topics under the existing Subject → Unit →
  Topic hierarchy (Paper I aptitude units for GA, CS units for the subject
  areas), and places rows **directly into their banks at creation**:
  GA → `gate-general-aptitude`, EM + CS → `gate-cs-original`.
- `scripts/publish-gate-cs-bank.ts` approves each staged question through
  the audited workflow engine (`applyWorkflowAction`), re-running
  `verifyStoredQuestion` per row so publication is backed by verification
  status, not editorial say-so. 120/120 approved; code-kind evidence is
  recorded as CLI-only by design.
- Five synthetic `FLOW-EM-*` fixture rows left in `gate-cs-original` by an
  interrupted verification run of an older flow suite were reclassified
  (not deleted) into the dedicated `gate-cs-em-complement` bank so the
  deliverable bank holds only editorial content.

### 4. Profile GATE-CS-2027 v1.4.0 — bank-scoped delivery

The shipped profile moves from 1.3.0 to **1.4.0** (supersedes 1.3.0,
published 2026-12-14): `metadata.bankCodes` now draws exclusively from
`['gate-general-aptitude', 'gate-cs-original']`. The UGC shared pool is
removed from the paper's banks now that 120 verified GATE-authored
questions exist; the delivered paper no longer borrows UGC practice
content. The 1.3.0 record remains in the database for historical
immutability, and `sync-exam-profiles` registered 1.4.0 (24 other records
unchanged, zero immutable drift).

### 5. Delivery through the engine

`verify-cbt-content.ts` assembles the full official paper from the
GATE-authored banks alone:

- General Aptitude: 10 questions / 15 marks (5 one-mark + 5 two-mark MCQs)
- Engineering Mathematics: 10 questions / 13 marks
- CS subject: 45 questions / 72 marks
- Total: 65 questions / 100 marks; all-correct attempt scores exactly 100
  with no penalty; the delivered paper mixes 32 MSQ/NAT questions with
  MCQs per the official format rules.

## Verification

- CLI bank validator: 120/120 questions pass; 63 carry executable evidence
  (math, code, sql, dfa, graph, boolean).
- DB verification suite (`scripts/verify-gate-cs-bank.ts`): **184 checks
  pass** — composition and placement, provenance discipline re-check,
  evidence re-run, registry and record lineage, pool classification,
  paper purity (all 65 delivered questions are GCS-authored), official
  section structure, negative-marking configuration, and UGC
  non-interference (the UGC combined paper still assembles 150 questions
  and the UGC bank suite stays 162/162).
- Engine suites re-run green after the profile bump: content 124 PASS,
  flow 82/82, interface 42/42, session 38/38, scoring 181/181,
  data foundation 77/77 (one stale exact-count assertion generalized for
  the multi-bank era), exam-profile registry green.
- Unit tests: 286/286 (272 prior + 14 new harness tests covering NAT blank
  options, MSQ keys, GATE-section syllabus mapping and evidence ties).
- `bun run lint` clean; `tsc --noEmit` clean for `src/`.

## Files

- `content/gate-cs/types.ts`, `content/gate-cs/manifest.ts` — typed bank
  format and the 11-area coverage plan with tag floors.
- `content/gate-cs/{ga,em,dl,coa,pds,alg,toc,cd,os,db,cn}-b*.ts` — 13 batch
  files, 120 questions.
- `scripts/validate-gate-cs-bank.ts` — CLI validation gate.
- `scripts/import-gate-cs-bank.ts`, `scripts/publish-gate-cs-bank.ts` —
  staging and audited approval pipelines.
- `scripts/verify-gate-cs-bank.ts` — 184-check database verification suite.
- `src/lib/qbank/verification.ts` — harness extension (NAT options,
  GATE-section mapping).
- `src/lib/exam/profiles/gate-cs-2027.ts` — profile v1.4.0.
- `tests/unit/qbank-verification.test.ts` — 14 new unit tests.
- `docs/cbt/gate-cs-bank-reports/` — coverage, validation and source
  register reports (mirrored in `download/gate-cs-bank/`).

## What is deliberately NOT claimed

- No actual GATE previous-year questions are included or implied; the
  indexed PYQ collection of PROMPT 11 is future work under Prompt 13
  (controlled expansion) once rights-cleared sources are identified.
- The 100-questions-per-topic planning target remains deferred to
  Prompt 13; this delivery sizes areas to keep the official paper
  assembled with a 2× buffer while review capacity stays meaningful.
- GATE-DA (Prompt 12) is untouched: its profile remains correctly
  unavailable pending its own bank.
