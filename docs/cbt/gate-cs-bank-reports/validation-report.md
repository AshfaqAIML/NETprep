# GATE CS & IT Original Practice Bank — Validation Report

Generated: 2026-12-14 · All gates executed against the live PostgreSQL 17.5
database and the shipped engine.

## Gate summary

| Gate | Result |
|---|---|
| CLI bank validator (`scripts/validate-gate-cs-bank.ts`) | 120/120 questions pass; 63 evidence objects re-executed |
| Import pipeline (`scripts/import-gate-cs-bank.ts`) | 120 created, 120 staged for review |
| Audited publication (`scripts/publish-gate-cs-bank.ts`) | 120/120 approved through the workflow engine |
| DB verification suite (`scripts/verify-gate-cs-bank.ts`) | **184/184 checks pass** |
| Content & assembly (`scripts/verify-cbt-content.ts`) | 124 PASS — GATE-CS-2027 v1.4.0 assembles 65 q / 100 marks, all-correct scores 100 |
| CBT flow suite | 82/82 |
| Candidate interface suite | 42/42 |
| Session lifecycle suite | 38/38 |
| Marking & evaluation suite | 181/181 |
| Data foundation suite | 77/77 |
| Exam profile registry | green — GATE-CS-2027 resolves to v1.4.0 |
| UGC bank regression suite | 162/162 (non-interference confirmed) |
| Unit tests | 286/286 (272 prior + 14 new harness tests) |
| ESLint | clean |
| `tsc --noEmit` (src) | clean |

## What the DB verification suite proved

1. **Composition** — 120 GCS rows, all published, all verified-stamped;
   20 GA rows in `gate-general-aptitude`, 100 subject rows in
   `gate-cs-original`; every row carries an official `gateSection` tag and
   no row claims a UGC syllabus unit.
2. **Provenance discipline** — zero rows reference previous-year material;
   all rows are `sourceType: practice` from the CS Prep GATE-CS original
   practice bank with per-question provenance statements.
3. **Evidence** — all 63 verification objects re-run: math/sql/dfa/graph/
   boolean in-process (pass), code recorded as CLI-only by design; every
   evidence row references the verification harness in `answerKeyRef`.
4. **Registry lineage** — 1.4.0 registered and published, resolves as
   current; the superseded 1.3.0 record preserved for historical
   immutability.
5. **Pools** — GA/EM/CS pools hold 20/20/80 GATE-authored candidates; the
   format mix keeps 30 MSQ/NAT candidates deliverable.
6. **Paper purity** — the assembled 65-question paper consists exclusively
   of GCS-authored rows (no UGC practice content borrowed), with the
   official structure GA 10/15, EM 10/13, CS 45/72 and 32 special-format
   questions; the 1/3-mark MCQ penalty and the no-penalty MSQ/NAT rules
   match the official pattern.
7. **UGC non-interference** — the UGC combined paper still assembles its
   full 150 questions; every UGC unit keeps a healthy pool (floor 34);
   GATE-DA-2027 remains correctly unavailable until its own bank exists.

## Corrections forced by the pipeline

During validation the executable harness rejected two authored answers
that hand-computation had gotten wrong — a divide-and-conquer recurrence
value (T(16) = 80, not 64: the base-case contributions matter) and a
recursive-call count (15, not 31: 2^n − 1 counts nodes, not 2·2^n). Both
were corrected in the source batch files before import. This is the
independent-verification requirement of the prompt working as intended:
answers enter the review queue only after surviving machine recomputation.
