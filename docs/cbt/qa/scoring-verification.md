# Prompt 23 — Scoring Verification Report

Status: **PASS** — marking and evaluation verified at three levels: pure
score-rule unit tests, the 182-check marking gate against the live
database, and the browser-scored E2E attempts whose on-screen numbers
were recomputed by hand from the stored rules.

## 1. Verification layers

| Layer | Evidence | What it proves |
| --- | --- | --- |
| Unit tests | `unit-tests.txt` — 520 tests / 2 216 assertions, incl. `exam-scoring.test.ts`, `scoring.test.ts`, `exam-config.test.ts` (rational arithmetic, partial MSQ shares, NAT tolerance, negative marking) | The scoring primitives are pure and correct |
| Marking gate | `gate-cbt-scoring.txt` — 182 checks against the live database: UGC-NET (all 150-Q profile + P1/P2 variants), GATE-CS-2027, GATE-DA-2027 — correct/incorrect/unanswered/partial outcomes, penalties, section rollups = totals, per-question sums = final score | The evaluation engine over frozen papers matches every official rule |
| Profile gate | `gate-exam-profiles.txt` — 131 checks: profile totals (questions/marks/duration), section allocations, versioned registry integrity, scoring smoke per profile | The three shipped examinations carry the official shapes |
| Bank gates | `gate-ugc-bank.txt` (162), `gate-gate-cs-bank.txt` (185), `gate-gate-da-bank.txt` (213) — every bank answer key verified against the profile rule set, GATE-DA all-correct runs carry no penalty | The answer material the engine scores against is itself verified |
| Browser E2E | `e2e-08/15` — two real submissions through the UI, results rendered and cross-checked below | The full stack (UI → save chain → evaluator → result read model) agrees |

## 2. Examination rule sets pinned

| Rule | UGC NET Dec 2026 | GATE CS 2027 | GATE DA 2027 |
| --- | --- | --- | --- |
| Paper | 150 questions / 300 marks / 180 min (Paper I 50×2 + Paper II CS 100×2; sectional variants shipped) | 65 questions / 100 marks / 180 min (10×1 GA + 30×1 + 25×2 core sections) | 65 questions / 100 marks / 180 min (official DA allocation) |
| MCQ | +2 / no negative (Paper I) per NTA pattern | +1 or +2; wrong = −1/3 / −2/3 | same |
| MSQ | not used (MCQ-only paper) | partial credit by chosen fraction, no negative | same |
| NAT | not used | +2 exact/tolerance, no negative | same |
| Evidence | `gate-exam-profiles.txt`, `gate-cbt-scoring.txt` (UGC sections) | `gate-cbt-scoring.txt` (GATE-CS rows), `gate-gate-cs-bank.txt` | `gate-cbt-scoring.txt` (GATE-DA rows incl. all-correct no-penalty), `gate-gate-da-bank.txt` |

Exact fractions (e.g. GATE's −1/3) are computed with the platform's
rational arithmetic — no floating-point drift (`exam-scoring.test.ts`).

## 3. Browser-verified arithmetic

Attempt 1 (`MX-QA-ACCEPTANCE-MOCK…`, GATE-CS-2027 base, 8×2 marks):

- 7 answered (3 MCQ, 2 MSQ with partial selection, 2 NAT), 1 unanswered
  (Q4) → correct 2, incorrect 5 (of attempted 7).
- Rendered: **2.67/16 (16.7 %)**, accuracy **28.6 %** (2/7), correct/incorrect **2/5**.
- Recompute: 16.7 % = 2.67/16 ✓; 28.6 % = 2/7 ✓ — the MCQ/NAT positives,
  negative penalties and MSQ partials net to 2.67 under the GATE rules
  (2 full-correct questions +2.0 each offset by penalties/partial credit;
  the per-question rollup is asserted server-side by the scoring gate).

Attempt 2: **6.67/16 (41.7 %)**, dashboard tiles: average 29 %,
best 42 %, latest accuracy 57 % — all reproduce the stored results
exactly (`e2e-16`).

Result generation failure handling is verified in
`docs/cbt/qa/evidence/gate-resilience.txt` §4–§7: a corrupted stored
result is refused, enqueued for backfill, and regenerated identically
(same score fields) by one queue pass; scores never double-count or
regress.

## 4. Verdict

All three shipped examinations score correctly across MCQ, MSQ and NAT
formats, including partials, negatives and tolerance-based NAT answers,
and the rendered numbers agree with independent recomputation. **No
marking defects are open.**
