# 20 — CBT Marking and Evaluation Engine (Prompt 8)

**Status:** implemented and verified on 2026-12-13 against live PostgreSQL 17.5.
**Commits:** see §6.
**Scope:** the centralized, server-side examination evaluator — a **versioned scoring strategy selected by the exam profile**, question-type evaluation for MCQ / MSQ / NAT (including explicit range-based numeric keys), the full result-field contract, and the strict separation of official scoring from NETPrep-derived analytics — per the Prompt 8 brief: *"Build a centralized server-side examination evaluator… Implement a versioned scoring strategy that is selected using the exam profile. Do not hardcode question types and marking logic inside the result page."*

The Prompt 5 governing constraint (no exam-specific conditions — all rules through configuration) is preserved by construction: the strategy registry is addressed by data (`marking.strategy`), and the result page renders whatever the scored result carries. No `family === …` / `code === …` branch was added anywhere in this prompt.

---

## 1. What was delivered

| # | Capability | Brief requirement | Where |
|---|---|---|---|
| 1 | **Versioned scoring strategies** — a registry of immutable `id@version` evaluation programs; the profile's `marking.strategy` selects one; results are stamped with it for audit | "Implement a versioned scoring strategy that is selected using the exam profile" | `scoring-strategy.ts` (new), `scoring.ts`, `types.ts` |
| 2 | UGC NET marking: +2 correct / 0 incorrect / 0 unanswered, no negative marking — expressed entirely through the profile's marking scheme (penalty fraction `none`), not by branching | "Apply the configured profile" | `ugcMarking()` (unchanged rules, now stamped) |
| 3 | GATE marking: +1 / +2 correct; −1/3 and −2/3 incorrect MCQ (exact rationals); MSQ and NAT never penalised — again pure configuration (fraction 1/3 of the question's own marks) | "Apply the appropriate official marking rules" | `gateMarking()` (unchanged rules, now stamped) |
| 4 | MCQ evaluation: exactly one correct choice | "Exactly one correct choice" | strategy `evaluateQuestion` |
| 5 | MSQ evaluation: exact-match set comparison, no partial marking | "Exact-match comparison… Do not award partial marks" | strategy (unchanged, now strategy-owned) |
| 6 | NAT evaluation: configured precision, absolute/relative tolerance — **plus explicit inclusive range keys** `[min, max]` | "Numerical comparison using the configured acceptance method and tolerance. Support decimal and range-based answers" | strategy + `NumericAnswerKey.range` |
| 7 | Question-type performance rollup: counts, marks, penalty, net, accuracy and time per response format, ordered by the profile's declared types | "Question-type performance" | `ResponseTypeScore`, `responseTypeScores()`, `CbtResult.responseTypes` |
| 8 | Result-field contract completed: total, max, correct/incorrect/unanswered, section-wise, question-type, accuracy, time, negative marks, percentage | "Result fields" | `ExamScoreResult` / `CbtResult` (+ result view card) |
| 9 | Official scoring kept separate from NETPrep-derived metrics, with an explicit provenance split documented at the type level and rendered in the report | "Keep official raw scoring separate from NETPrep-derived performance metrics" | §3, `CbtResult` field docs |
| 10 | Independent verification: 43 unit tests + a 153-check live-DB suite whose expectations are hand-computed in integer sixths (the engine's fraction code is never used to produce them) | "Independent tests with manually calculated expected results" | `tests/unit/exam-scoring.test.ts`, `scripts/verify-cbt-scoring.ts` |
| 11 | Save-boundary corruption defences re-verified end-to-end: unknown options, non-numeric / NaN NAT values refused with 400 `INVALID_RESPONSE`; wrong-shaped payloads ignored; MSQ duplicates normalized | "corrupted answer data" | verification suite §3 |

## 2. Architecture: the strategy registry

```
ExamProfile.marking.strategy?  ──►  resolveScoringStrategy()
        │                                │
        │  { id: 'netprep-standard',      ▼
        │     version: 1 }        ┌────────────────────────┐
        ▼                        │ SCORING_STRATEGIES     │
  (absent = default)             │ 'netprep-standard@1'   │  immutable, versioned
                                 └────────────────────────┘
                                          │ evaluateQuestion(profile, question, response)
                                          ▼
                                 QuestionScore (exact rationals)
```

- **Selection is data.** `MarkingScheme.strategy?: { id, version }` is optional; profiles stored before Prompt 8 carry no field and resolve to `netprep-standard@1` — the exact behaviour those profiles were configured and verified with. No stored result can silently change meaning.
- **Strategies are immutable.** Registering a behaviour change means a new version (e.g. a future `netprep-standard@2` with GATE MSQ partial marking, should an official bulletin ever introduce it). The result's `strategy` stamp makes every score reproducible: strategy + profile version + paper + responses ⇒ the same result, always.
- **Validation closes the loop.** `validateExamProfile` rejects unknown or malformed strategy references (`UNKNOWN_SCORING_STRATEGY`, `INVALID_SCORING_STRATEGY_REF`); the Zod marking schema accepts the optional field. `scoreExam` refuses to run with an unresolvable strategy even when profile validation is skipped — a hand-edited configuration object can never be scored.
- **The shared evaluation surface** (`ScoringStrategy`: `evaluateQuestion`, `penaltyForIncorrect`, capabilities) is what the orchestrator (`scoring.ts`) calls. `scoreQuestion` and the paper builder's penalty summary (candidate-facing marking chips) delegate through the same strategy, so the interface, the API and the score can never disagree about the rules.

## 3. Official scoring vs NETPrep-derived analytics

| Official (produced by the strategy; auditable, exact) | NETPrep-derived (computed by the platform layer for guidance) |
|---|---|
| `totals.rawScore` / `finalScore` + `exact.{rawScore,finalScore}` rationals | `totals.percentage`, `totals.accuracy` |
| `sections[]` per section (signed, additive) | `papers[]` (UGC Paper I/II rollups) |
| `responseTypes[]` per question type | `units[]` (UGC official-syllabus units) |
| `questions[]` per-question outcomes, marks, penalties | `timeSpentSec`, per-question `timeSpentSec` |

The split is structural (engine vs platform layer), documented at the type level (`CbtResult` field docs), and stated in the report; `resultJson` keeps both groups in one stored document, which is what the result view renders — the official fields drive the score cards, the derived fields drive the coaching panels. The new **strategy stamp** (`result.strategy`) travels with the official block.

## 4. Range-based numeric keys

`NumericAnswerKey.range?: { min, max }` expresses an accepted interval directly. When present, the range is authoritative (value/tolerance are ignored), inclusive at both ends after precision rounding, and validated (`min <= max`, finite numbers — `INVALID_ANSWER_KEY`). Delivered through `paper-builder`, authored ranges will arrive with the bank-administration work (Prompt 9), where the bank columns for them belong; today's tolerance-based keys (absolute mode) are the same semantics expressed around a centre value, and the engine now supports both.

## 5. Verification evidence

**Unit (43 tests in `exam-scoring.test.ts`, including 23 new):** strategy selection and stamping (default, declared, unknown, malformed, registry); range keys (endpoints inclusive, outside rejected, range-over-tolerance precedence, precision interplay, malformed range rejection); type rollup (GATE MCQ/MSQ/NAT reconciliation with official totals, profile-type ordering, UGC single-type); corrupted data (unknown question ids ignored, garbage numerics → unanswered, blank selections → unanswered, MSQ duplicate/blank normalization, negative time clamped, keyless question can never award marks — official penalty direction).

**Live database (`bun scripts/verify-cbt-scoring.ts`, 153 checks, self-cleaning):**

1. *UGC NET marking* — 50-question P1 attempt: 7 correct / 5 wrong / 38 unanswered ⇒ final score **14**, penalty 0, accuracy 58.33%, exact `14/1`; DB columns (`score`, `penalty`, counts) match; single-type rollup reconciles including time.
2. *GATE CS marking* — 65-question attempt mixing 3 correct 1-mark + 2 correct 2-mark MCQs, 2 wrong 1-mark + 3 wrong 2-mark MCQs, 2 exact-match MSQs, 2 tolerance-correct NATs, 1 wrong MSQ, 1 wrong NAT, rest unanswered ⇒ **exact final score 37/3** (12.33), penalty exactly **8/3**, hand-computed in integer sixths by an independent gcd reducer in the script; per-type rollups and top-level sections reconcile; strategy stamped.
3. *Save-boundary corruption* — invalid option / non-numeric / NaN NAT answers refused with 400 `INVALID_RESPONSE`; an MSQ-shaped payload on an MCQ is ignored (no answer planted); duplicated MSQ selections normalize and still score exact-match correct.
4. *Strategy selection* — all 6 registry profiles declare `netprep-standard@1`; all 25 published live profile rows (stored pre-Prompt-8, fieldless) resolve to the default without changing meaning.

**Regression quality bar (all green):** `bun test tests/unit/` — 261 tests / 1020 assertions; `exam:verify` profiles; `exam:verify:cbt` content; `exam:verify:flow` — 82 checks; `exam:verify:interface` — 42 checks; `exam:verify:session` — 38 checks; `bun run build` — 50/50 static pages.

## 6. Files changed

**New:** `src/lib/exam/scoring-strategy.ts`, `scripts/verify-cbt-scoring.ts`, this document.
**Modified (engine):** `types.ts` (strategy ref + range + `ResponseTypeScore` + `ScoringStrategyStamp` + result fields), `scoring.ts` (orchestrator: delegation, rollup, stamp), `schema.ts` (optional strategy field), `validate.ts` (strategy validation), `paper.ts` (range validation), `profiles/common.ts` (both marking factories stamp the strategy), `index.ts` (barrel export).
**Modified (CBT layer):** `src/lib/cbt/types.ts` (`CbtResult.strategy?` + `responseTypes?` with provenance docs), `src/lib/cbt/attempt.ts` (`buildResult` passes both through), `src/components/views/exam-result-view.tsx` (question-type performance table; strategy audit line in the header).
**Tests:** `tests/unit/exam-scoring.test.ts` (+23 tests), `package.json` (`exam:verify:scoring`).

Backwards compatibility: every addition is optional or additive — stored profiles, stored papers, stored results and the first-party API shapes are unchanged; a pre-Prompt-8 result re-renders today exactly as it did before (the new UI blocks render only when present).

## 7. Honesty record

- The GATE DA bank still has no Data Science & AI questions (pre-existing since Prompt 4); its profile's marking machinery is nevertheless verified through the shared strategy path and the GATE CS live attempt.
- Explicit authored range keys are engine-complete but not yet expressible in the question-bank schema; they arrive with the bank-administration prompt (Prompt 9). Today's shipped profiles use value/tolerance keys.
- The strategy stamp appears on results submitted after Prompt 8; earlier stored results correctly render without it (`result.strategy?` optional, UI gated).
