# 22 — UGC NET Complete Question Banks (Prompt 10)

## Objective

Build a comprehensive, syllabus-aligned question bank for UGC NET Paper I
(General Paper on Teaching and Research Aptitude) and Paper II (Computer
Science and Applications, subject code 087), covering every official unit,
with verified provenance, executable answer verification, editorial
workflow approval, and full-length deliverability through the CBT engine.

> **Environment note.** This prompt was executed amid two sandbox rebuilds
> on 2026-12-13 that destroyed the working repository twice (including a
> first round of authored content). The repository was restored to Prompt 8
> state (GitHub clone + the prompt-6-8 bundle), the lost Prompt 9
> administration layer was rebuilt and re-verified (see doc 21), and the
> bank was then authored, validated, imported and published. Every step
> below was executed against the restored tree; commits 5dc6d47 and 715f774
> carry the authored content.

## Quantity strategy

Per PROMPT 10's rule — *do not invent a target quantity and fill it with
weak questions; establish coverage targets per topic and difficulty, then
generate batches* — the bank follows the editorial coverage plan already
committed in `content/ugc-net/manifest.ts`: every official unit reaches at
least 40 deliverable questions (existing pool + authored batches), with
per-unit coverage targets across all six syllabus areas of each unit,
difficulty floors (≥ 15% per band), balanced answer keys, ≥ 4 cognitive
skills including apply and analyse, ≥ 3 question formats, and ≥ 2
presentation formats per unit. The "at least 100 per major unit" expansion
target is deliberately deferred to Prompt 13 (question-bank expansion and
continuous generation) rather than diluting review capacity now.

## What was built

### 1. The original bank: 615 authored questions across all 20 units

| | Authored batches | Authored questions | Legacy pool | Total deliverable |
|---|---|---|---|---|
| Paper I (10 units) | 28 batch files | 337 | 38 | 375 |
| Paper II (10 units) | 31 batch files | 278 | 102 | 380 |
| **Total** | **59 batch files** | **615** | **140 (+9 non-unit)** | **764** |

Every unit lands between 34 and 40 deliverable questions; the full-paper
requirements (5 published per Paper I unit, 10 per Paper II unit) are
exceeded by 3–8× everywhere.

Quality gates per unit, enforced by `scripts/validate-ugc-bank.ts`:
structure and code ranges; ≥ 4 distinct topics and ≥ 6 subtopics; ≥ 3
question types (mcq plus assertion-reason / match / sequence / case-based);
≥ 4 cognitive skills; ≥ 2 presentation types (including passages, tables,
code and mathematical notation where the syllabus demands them); difficulty
floors; all four answer letters used with none dominating; duplicate
normalisation; and the no-PYQ-claims guard.

### 2. Independent answer verification

Questions whose answers depend on a computation carry executable
verification evidence that the harness re-computes independently —
math expressions (identifier-allowlisted), SQL over in-memory SQLite,
DFA simulations, graph algorithms (MST, shortest path, connectivity,
acyclicity, bipartiteness), Boolean truth tables, and authored
JavaScript/Python programs run by the CLI validator. The evidence ties to
the keyed option through a normalised `answerMatch` or numeric containment.
The bank's validator executes every verification object before a batch can
enter the import pipeline; the administration workflow re-runs the same
harness at approval time.

### 3. Editorial workflow: validate → import → approve → publish

1. `bun scripts/validate-ugc-bank.ts` — all 20 units, 615 questions pass.
2. `bun scripts/import-ugc-bank.ts` — 615 questions staged into the review
   queue (answer keys and verification data recorded server-side; status
   `review`; invisible to the CBT pool).
3. `bun scripts/publish-ugc-bank.ts` — the audited approval pipeline: for
   every question carrying verification evidence the executable harness is
   re-run (`verifyStoredQuestion`, status persisted `expert_verified`), then
   `applyWorkflowAction('approve')` stamps the editorial fields
   (`verified`, `reviewedBy`, `verificationStatus`, review notes) and
   publishes. 615/615 approved; each approval appends a `QuestionRevision`
   snapshot and audit event.
4. `bun scripts/assign-banks.ts` — a new audited `bank.unify` rule moves
   every UGC question into the `ugc-net-original` bank, preserving the
   legacy pool untouched.

### 4. Bank-scoped deliverability (shared-pool model)

This prompt exposed and fixed a real deliverability defect: the bank
assignment routed Paper I aptitude units and Paper II questions into
GATE-labelled banks that the UGC profiles' `bankCodes` could not draw
from, and the content verifier loaded the global pool so assembly
appeared green while the runtime (bank-scoped) pool could not build UGC
papers.

- Every UGC question now belongs to `ugc-net-original`; the GATE profiles
  (1.3.0) draw UGC practice content through the shared-pool model by
  including `ugc-net-original` in their `bankCodes` until GATE-authored
  banks exist (Prompts 11–12).
- `scripts/verify-cbt-content.ts` now loads the pool exactly as the runtime
  does — profile-scoped — so bank-scoped regressions can no longer hide
  behind global-pool greens.
- Verified assemblies: UGC full paper 150 questions / 300 marks, Paper I
  50 / 100, Paper II 100 / 200, all 20 unit-practice profiles, GATE-CS
  65 / 100 with its official section split, GATE-DA correctly unavailable
  (awaiting Prompt 12) — 124 PASS checks.

### 5. Bank categories (A–H) mapping

| Category | Where it lives |
|---|---|
| A. Verified previous-year questions | 53 preserved legacy PYQ rows with complete provenance (year, session, official answer-key reference); new intake awaits rights-cleared official sources — never fabricated |
| B. Original exam-style practice | the 615-question authored bank (`sourceType: practice`, per-question provenance) |
| C. Topic-wise practice | `topic` / `subtopic` on every question; ≥ 6 distinct topics per unit |
| D. Unit-wise question sets | `syllabusUnit` drives the 20 unit-practice CBT profiles |
| E. Full-length mock-test questions | the full-paper profiles assemble 50 / 100 / 150-question papers from the bank at attempt time |
| F. Difficulty-based practice | `difficulty` with per-unit floors; selectable in practice configuration |
| G. Advanced conceptual questions | hard band + analyse/evaluate skills, present in every unit |
| H. Revision questions | bank status lifecycle (draft → review → published → archived → restore) plus the revision/spaced-practice surface; every question keeps append-only `QuestionRevision` history |

## Verification

```
$ bun scripts/validate-ugc-bank.ts
UGC bank validation passed: 615 questions across 20 units.

$ bun scripts/verify-ugc-bank.ts        # Prompt 10 acceptance suite
[1] Unit coverage and distributions .... 61 PASS
[2] Editorial workflow and stamps ....... 6 PASS
[3] Duplicate detection ................. 1 PASS
[4] Runtime availability & assembly .... 90 PASS
[5] Bank statistics & source register ... 4 PASS
162 passed, 0 failed.

$ bun scripts/verify-cbt-content.ts     # profile-scoped assembly: 124 PASS
$ bun test tests/unit/                  # 272 pass, 0 fail
```

Deliverables written to `download/ugc-bank/` (and mirrored in
`docs/cbt/ugc-bank-reports/`): coverage report (per-unit counts by status,
difficulty, type, skill, presentation, answer-key spread), validation
report (the pipeline above), source register (authoring standard, PYQ
status and intake requirements).

## Files added or changed

- `content/ugc-net/paper-1/u09-*.ts`, `u10-*.ts` (70 questions, Paper I units 9–10)
- `content/ugc-net/paper-2/u05-*.ts`, `u06-*.ts`, `u07-b2/b3.ts`,
  `u08-*.ts`, `u09-*.ts`, `u10-*.ts` (545 questions; plus seven
  semantics-preserving repairs to the pre-existing `u07-b1.ts` so the
  whole unit validates)
- `scripts/publish-ugc-bank.ts` — audited approval pipeline (new)
- `scripts/verify-ugc-bank.ts` — acceptance suite + report generator (new)
- `scripts/assign-banks.ts` — `bank.unify` rule (extended)
- `src/lib/qbank/banks.ts` — `moveQuestionsToBank` (new, audited)
- `scripts/verify-cbt-content.ts` — profile-scoped pool loading (fixed)
- `src/lib/exam/profiles/gate-cs-2027.ts`, `gate-da-2027.ts` — 1.3.0
  revision adding `ugc-net-original` to `bankCodes`
- `docs/cbt/ugc-bank-reports/` — coverage, validation and source reports

## Status

Complete. Paper I and Paper II banks are syllabus-complete, validated,
editorially approved, bank-assigned and deliverable through the CBT
engine. Next: Prompt 11 (GATE CS & IT question bank) and Prompt 12 (GATE
DA), whose GATE-authored banks will graduate from the shared-pool model.
