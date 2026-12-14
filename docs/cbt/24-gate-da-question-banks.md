# 24 — GATE Data Science & AI Complete Question Bank (Prompt 12)

## Objective

Build the complete original question bank for GATE 2027 Data Science and
Artificial Intelligence (DA): the seven official syllabus sections, the
MCQ/MSQ/NAT format mix, independently verified mathematical and algorithmic
answers, a year-wise PYQ register for the (comparatively young) paper, and
full-length deliverability of the official 65-question / 100-mark paper
through the CBT engine — without borrowing UGC practice content.

## Provenance and rights

GATE examination papers and answer keys are published by the administering
institute under terms that do not permit verbatim reuse in third-party
products. This bank therefore contains **zero actual previous-year
questions**: every row is authored for NETPrep, marked `sourceType: practice`
with source `NETPrep GATE-DA original practice bank`, `isPYQ: false`, and a
per-question provenance statement. The validator enforces the discipline
mechanically (any text claiming to be a past examination question fails
validation), and the DB verification suite re-checks it on stored rows. The
year-wise register of the officially available DA papers (2024–2026) lives in
[`pyq-register.md`](./gate-da-bank-reports/pyq-register.md) and points to the
official sources rather than reproducing them.

## Official syllabus structure (preserved exactly)

The GATE 2027 DA subject component has **no separate Engineering Mathematics
part** — all 85 subject marks come from the seven syllabus sections
(`GDA-02`, `GDA-03`; taxonomy ids `GATE-DA-S01…S07` from
[`14-syllabus-taxonomy.md`](./14-syllabus-taxonomy.md)):

| Section id | Official section | Authored | MCQ | MSQ | NAT | Evidence |
|---|---|---|---|---|---|---|
| GATE-DA-S01 | Probability and Statistics | 16 | 10 | 2 | 4 | 13 |
| GATE-DA-S02 | Linear Algebra | 14 | 10 | 2 | 2 | 11 |
| GATE-DA-S03 | Calculus and Optimization | 10 | 7 | 1 | 2 | 8 |
| GATE-DA-S04 | Programming, Data Structures and Algorithms | 16 | 12 | 2 | 2 | 15 |
| GATE-DA-S05 | Database Management and Warehousing | 12 | 8 | 2 | 2 | 6 |
| GATE-DA-S06 | Machine Learning | 16 | 10 | 3 | 3 | 12 |
| GATE-DA-S07 | Artificial Intelligence | 14 | 10 | 2 | 2 | 8 |
| **Total** | | **98** | **67** | **14** | **17** | **73** |

General Aptitude (10 questions / 15 marks) is **not re-authored**: GATE GA is
a common section across papers (`GC-07`), and the profile draws its aptitude
questions from the shared `gate-general-aptitude` bank authored under
Prompt 11 (20 MCQ-only rows).

## Editorial syllabus taxonomy (deliverable)

The importer creates, idempotently, a dedicated editorial subject
**Data Science & Artificial Intelligence** (`data-science-ai`, subject code
`DA`) whose seven units carry the exact official section names, and hosts
every bank topic under its section's unit. Study views therefore render the
DA syllabus through the same Subject > Unit > Topic hierarchy as UGC and
GATE-CS content. The DB suite asserts the subject exists with exactly seven
official-section units and that every unit hosts its topics.

## What was built

### 1. `content/gate-da/` — the typed bank

- `types.ts` — the typed authoring format (mirrors the Prompt-11 format;
  `GateDaSection` is `general-aptitude | data-science-ai`, evidence schema
  shared with `src/lib/qbank/verification.ts`).
- `manifest.ts` — the seven-area coverage plan (topic strings transcribed
  from the official syllabus), tag floors per area, paper requirements
  (GA 10 / DA 55) and the editorial subject declaration.
- 13 batch files (`ps-b1/2`, `la-b1/2`, `co-b1`, `pda-b1/2/3`, `dbw-b1`,
  `ml-b1/2`, `ai-b1/2`) with 98 original questions, codes `GDA-PS-001` …
  `GDA-AI-014`.

### 2. Independent executable verification — 73 evidence objects

Every computable answer carries evidence the harness re-computes before
import: **math 41, code 25 (JavaScript/Python), SQL 3 (in-memory SQLite),
Boolean truth-tables 3, graph 1** (Dijkstra via the harness's independent
implementation). Examples of what the evidence pins down: the Bayes posterior
0.0876, the normal tail 1 − Φ(1) via `erf`, the candidate-key enumeration
(AB, BC, BD), the chi-squared expected counts, k-means centroid updates, the
alpha-beta pruning trace (3 leaves pruned), minimax values, OLS slope 1.8,
information gain 0.15 bits, and every SQL result set. Authored programs run
only in the CLI validator by design — HTTP routes never spawn authored
processes; the DB suite re-verifies in-process kinds and records code
evidence as CLI-only.

The validator forced corrections during the build exactly as designed:
reclassifying options that duplicated after normalisation (logic formulas that
differ only in stripped symbols), adding `answerMatch` ties so verified values
are provably attached to the correct option, and splitting conceptual
questions from `mathematical` presentation when no formula is displayed.

### 3. Validation, import, publication and verification pipelines

| Stage | Script | Result |
|---|---|---|
| Technical gate | `scripts/validate-gate-da-bank.ts` | 98 questions, 7 areas, 73 evidence objects; distribution, tag-floor, cross-bank dedupe vs UGC + GATE-CS banks, provenance discipline |
| Review staging | `scripts/import-gate-da-bank.ts` | taxonomy ensured; 98 staged in `review`, placed directly into `gate-da-original` |
| Audited approval | `scripts/publish-gate-da-bank.ts` | 98/98 approved through `applyWorkflowAction` with per-row evidence re-runs |
| Registry | `scripts/sync-exam-profiles.ts` | `GATE-DA-2027@1.4.0` created; 1.3.0 preserved; zero immutable drift |
| DB verification | `scripts/verify-gate-da-bank.ts` | **213/213 checks** (composition, taxonomy, evidence re-run, registry lineage, pools, paper purity, non-interference) |

### 4. Profile `GATE-DA-2027` v1.4.0 (supersedes 1.3.0)

`metadata.bankCodes` now draws exclusively from
`['gate-general-aptitude', 'gate-da-original']` — with 98 verified DA-authored
rows published, the delivered paper no longer borrows UGC practice content,
and the "content in preparation" availability note is gone. Assembly:
GA 10 q / 15 marks + DA 55 q / 85 marks = 65 questions / 100 marks; the
engine plans the subject component as 25 × 1-mark + 30 × 2-mark (85 marks
fixed, count engine-planned per `GDA-02`); 31 MSQ/NAT questions in the
delivered mix; all-correct scores exactly 100. The 1.3.0 record remains in
the database for historical immutability.

## Coverage highlights (prompt requirements → where they live)

- **Numerical accuracy, rounding, tolerance, notation, multi-step calculations,
  validated ranges** — every NAT question declares an absolute tolerance and
  precision (e.g. Bayes 0.0876 ± 0.001, exponential 0.670, binomial 0.21875),
  and 17 NAT + 41 math evidence objects re-derive the keys.
- **Machine learning: conceptual vs numerical kept distinct** — e.g. the
  leakage question (conceptual) sits beside the precision computation
  45/55 (numerical); data leakage, overfitting, bias-variance,
  regularisation, evaluation metrics, optimisation (gradient step,
  Newton step) and model assumptions all have dedicated rows.
- **AI reasoning under uncertainty** — chain screening-off (conditional
  independence), exact inference by enumeration (variable elimination
  mechanics), approximate inference by rejection sampling, likelihood
  weighting; plus propositional/predicate logic and informed/uninformed and
  adversarial search (minimax, alpha-beta with a pruning count).
- **Statistics** — counting, Bayes, conditional expectation context,
  descriptive statistics, discrete/continuous distributions, CLT,
  confidence-interval margins, z/t selection, chi-squared expected counts.

Detailed matrices: [`gate-da-bank-reports/coverage-report.md`](./gate-da-bank-reports/coverage-report.md).

## Suite maintenance (multi-bank era)

- `scripts/verify-ugc-bank.ts`: the published-total invariant was extended for
  the third authored bank — the database now legitimately holds
  615 UGC-authored + 120 GATE-CS-authored + 98 GATE-DA-authored + 149
  preserved pre-existing rows; the 149-preservation invariant is unchanged.
- `scripts/verify-gate-cs-bank.ts`: the "DA unavailable until Prompt 12"
  check flipped to assert GATE-DA-2027@1.4.0 availability and a ≥55
  data-science pool.
- `tests/unit/exam-config-engine.test.ts`: the DA content-readiness-note test
  became a two-state availability flip test (empty pools → unavailable;
  Prompt-12 pools → green, no note).
- `scripts/verify-exam-profiles.ts`: two stale pre-1.2.0 assertion classes
  repaired — date resolution now uses each profile's own `effectiveFrom`
  (all shipped profiles moved to 2026-12-13/14 by the verified-profile
  revisions), and the P2-CS language check now matches the 1.2.0 repair
  (reviewed Hindi presentation with English fallback). Both classes had been
  failing at `146a771` already; they now pass.

## Verification (final gates)

```
bun scripts/validate-gate-da-bank.ts     # 98 questions, 73 evidence objects
bun scripts/import-gate-da-bank.ts      # 98 staged (taxonomy ensured)
bun scripts/publish-gate-da-bank.ts     # 98/98 approved
bun scripts/sync-exam-profiles.ts        # GATE-DA-2027@1.4.0 created
bun scripts/verify-gate-da-bank.ts      # 213/213
bun scripts/verify-gate-cs-bank.ts      # 185/185
bun scripts/verify-ugc-bank.ts          # 162/162
bun scripts/verify-cbt-content.ts       # complete (DA 65q/100m from GATE banks)
bun scripts/verify-cbt-flow.ts          # 82/82
bun scripts/verify-cbt-interface.ts     # 42/42
bun scripts/verify-cbt-session.ts       # 38/38
bun scripts/verify-cbt-scoring.ts       # 182/182
bun scripts/verify-cbt-data-foundation.ts # 77/77
bun test                                # 307/307
bun run exam:verify                     # all profiles verified
```

Machine-readable mirror: `download/gate-da-bank/bank-verification.json`.
