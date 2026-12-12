# 17 — Universal Configuration-Driven Exam Engine (Prompt 5 Implementation Report)

**Status:** implemented and verified · **Scope:** Prompt 5 against the persisted
profile store (doc 16) and the verified official blueprints (docs 12-15).
**Constraint honoured:** *"Do not place exam-specific conditions throughout the
application. All rules must be accessed through the configuration engine."*
After this prompt, no `family === …` / `code === …` rule branch remains outside
the profile configuration itself.

---

## 1. What was built

| Layer | Deliverable |
| --- | --- |
| Profile schema | `AccessibilityConfig` (compensatory-time policy, assistive tools, interface guarantees) + `SectionSelection.poolKey` / `plannedCount` configuration hints, all Zod-validated with new semantic checks |
| Rule validation engine | New error codes: `DUPLICATE_POOL_KEY`, `PLANNED_COUNT_MARKS_OUT_OF_RANGE`, `PLANNED_COUNT_MARKS_UNACHIEVABLE`, `GROUP_PLANNED_COUNT_MISMATCH`, `REDUNDANT_PLANNED_COUNT`, `MISSING_COMPENSATORY_TIME_CAP`, `UNSUPPORTED_TIME_WITH_CAP`, `MINUTES_BASIS_WITH_PERCENT_CAP`, `DUPLICATE_ASSISTIVE_TOOL`; warning `MISSING_ACCESSIBILITY_CONFIG` |
| Selection engine | `selectCbtPaper` rewritten as a pure walk over leaf sections; per-section semantics chosen by the section's own rules (fixed-slot / topic-balanced / uniform / marks-fixed), pools resolved through `selection.poolKey` |
| Availability engine | `requirementsForProfile` derived from the same section configuration (topics → per-topic requirements; otherwise pool count vs official/planned count); readiness notes from `metadata.availabilityNote` |
| Accessibility runtime | `startAttempt` extends the server-authoritative deadline and `durationSec` with granted compensatory time according to the profile policy |
| Immutability | A profile version referenced by an `ExamAttempt` is immutable even in `draft`; the reference checker is injectable for unit testing |
| Marking conformance | UGC NET dropped-question policy corrected to `award-attempted` (register UG-15; bulletin Ch 3.5 item 6(c)) — see §7 |
| Verification | 42-test acceptance suite (`exam-config-engine.test.ts`), 4-test marking conformance suite, 11 new DB checks (77 total) |

## 2. Prompt 5 requirements → implementation map

| Prompt 5 requirement | Where |
| --- | --- |
| Profile registry | `ExamProfileRegistry` (in-memory, Prompt 4) + `DbExamProfileRegistry` (persisted) — unchanged semantics, now the only path the application uses |
| Version resolver | `resolve(code, { at })` effective-window resolution; `get(code, version)` exact retrieval for historical attempts; `supersedes` lineage |
| Rule validation engine | `validateExamProfile` = Zod structure (schema.ts) + semantic checks (validate.ts), extended per §1 |
| Section configuration | `ExamSection` tree (groups/leaves, kinds, per-section language, timing, instructions) |
| Question distribution configuration | `QuestionRule` (response type × marks × count) + `selection.topicIds` (per-topic balance) + `selection.plannedCount` (marks-fixed components) |
| Marking configuration | `MarkingScheme` (negative-marking fractions as exact rationals, MSQ exact-match, NAT tolerance, dropped-question policy) |
| Timer configuration | `durationMinutes` + per-section `SectionTiming` |
| Accessibility settings | `AccessibilityConfig` + `CandidateAccommodation` application at attempt start |
| Calculator settings | `NavigationConfig.calculator` (`none` UGC / `virtual` GATE) |
| Language settings | `LanguageConfig` + per-section overrides (UGC bilingual, GATE English-only) |
| Result configuration | `ResultConfig` (rounding, clamping, breakdowns, accuracy basis) |
| Zod | already the validation solution; extended, schema stays `.strict()` |
| Immutable once referenced | published/retired rows immutable (Prompt 4) + **new**: drafts referenced by attempts immutable (§5) |
| Changes create a new version | all shipped profiles bumped `1.0.0 → 1.1.0` with `supersedes` lineage and a fresh effective window |

## 3. Configuration-driven selection (the de-branching)

Before Prompt 5, `selectCbtPaper` dispatched on `profile.family === 'UGC_NET'`
and `profile.code === 'GATE-DA-2027'`; availability switched on
`profile.code`. Both are now derived from each leaf section's declared
configuration:

```text
for each leaf section (tree order):
  pool     ← pools[section.selection.poolKey ?? section.id]
  if rules have fixed counts           → fixed-slot semantics   (GATE GA)
  else if single denomination + topics → topic-balanced          (UGC papers)
  else if single denomination + count → uniform single-response (UGC practice)
  else                                  → marks-fixed            (GATE EM/CS/DA)
```

- **Fixed-slot** (GATE General Aptitude): the rules' counts give the exact
  1/2-mark slots; easier questions get the one-mark slots.
- **Topic-balanced** (UGC Paper I/II): `selection.topicIds` lists the ten
  official unit codes; the paper draws an equal share from each unit
  (`50/10 = 5`, `100/10 = 10`), preserving official-unit coverage.
- **Marks-fixed** (GATE Engineering Mathematics / CS / DA): the official
  pattern fixes marks, not counts; `selection.plannedCount` (EM 10, CS 45)
  derives the two-mark count from `marks − count`, and validation guarantees
  the plans reconstruct the group's official 55-question subject total.
- Sectional practice stays **metadata-driven** (`metadata.practiceUnit`),
  not code-driven.

Availability mirrors the same derivation: topic sections report one
requirement per unit; pool sections report pool count vs official/planned
count. `GATE-DA`'s readiness note now comes from
`metadata.availabilityNote` instead of a code branch. UI badges render the
configured family label.

## 4. Accessibility settings

```ts
accessibility: {
  compensatoryTime: { supported, basis: 'percent' | 'minutes',
                      maxPercent, requiresApproval },
  permittedTools: ['scribe', 'screen_reader', 'magnifier'],
  keyboardNavigable, screenReaderTested,
  highContrastAvailable, fontScalingAvailable,
}
```

- UGC NET caps compensatory time at the bulletin's 20 % (percent basis);
  GATE profiles allow the institute's own provisions with admin approval.
- `compensatoryTimeSec(profile, userId)` applies only grants matching the
  policy basis (percent grants capped at `maxPercent`; minute grants on a
  minutes basis; scribe/screen-reader grants never affect timing).
- Published profiles without the block warn `MISSING_ACCESSIBILITY_CONFIG`
  (drafts do not) — old stored rows remain readable, so the persisted store
  is backward compatible.

## 5. Immutability semantics (complete matrix)

| Profile state | Referenced by attempt? | Replaceable by seed sync? |
| --- | --- | --- |
| draft | no | yes (`draft-update` / `draft-repair`, audited) |
| draft | **yes** | **no** — `profile.referenced-immutable` audit + immutable drift |
| published / retired | any | no (Prompt 4 behaviour, unchanged) |

All configuration changes create a new version — the shipped profiles moved
to `1.1.0` with `supersedes: '<code>@1.0.0'`; historical `1.0.0` rows remain
byte-explainable for stored attempts.

## 6. Marking conformance fix (found during verification)

The blueprint-profile validator surfaced a real defect: the register (F-1)
documents UGC's official dropped-question rule (UG-15, **VERIFIED**:
bulletin Ch 3.5 item 6(c) — dropped/wrong/none-correct questions award
marks **only to candidates who attempted them**), yet `ugcMarking()`
configured `award-all`. An earlier register draft had claimed this fixed in
Prompt 4; git history disproved the claim, so the register row now records
the truth and the fix:

- `ugcMarking() → droppedQuestion: 'award-attempted'` (citation in code).
- `tests/unit/question-bank.test.ts` pins all 23 UGC profiles to
  `award-attempted`, the GATE profiles to their explicitly-labelled platform
  policy `award-all` (GC-26), and exercises both policies through the
  scoring engine.
- All three JSON templates in `docs/cbt/profiles/` re-exported from the
  corrected seeds; the standalone validator passes.

## 7. Verification evidence (all executed, not claimed)

| Check | Result |
| --- | --- |
| `bun test tests/unit/` | **177 pass / 0 fail** (was 131; +42 acceptance, +4 conformance) |
| — acceptance 1-7 (`exam-config-engine.test.ts`) | 42 pass, incl. exact `-1/3` / `-2/3` rationals through the scoring engine |
| `bun scripts/verify-cbt-data-foundation.ts` | **ALL 77 CHECKS PASSED** (was 67; +11: version resolution, referenced-draft immutability, dropped-question scoring) |
| `python3 docs/cbt/profiles/validate-blueprint-profiles.py` | **All 3 templates valid** |
| Template ↔ seed checksums | byte-identical (re-exported from `profileToRecordColumns`) |
| Production build | `bun run build` passes |

## 8. Acceptance criteria mapping (Prompt 5's seven groups)

| # | Prompt 5 acceptance criterion | Test |
| --- | --- | --- |
| 1 | Duration and question counts | `acceptance 1:*` (180/150/50/100; 180/65 ×2; resolved counts) |
| 2 | Total allocated marks | `acceptance 2:*` (300 = 100+200; 100 = 15+85) |
| 3 | Question-format compatibility | `acceptance 3:*` (UGC single-only; GATE MCQ/MSQ/NAT; rules ⊆ profile formats; GA fixed slots) |
| 4 | Section allocation | `acceptance 4:*` (GA 10Q/15M; subject 55Q/85M; EM 13 + CS 72; plans 10+45) |
| 5 | Correct marking-rule references | `acceptance 5:*` + `question-bank.test.ts` (fractions from config; MSQ/NAT zero; dropped-question policies) |
| 6 | Historical version resolution | `acceptance 6:*` + DB stage `profile version resolution` |
| 7 | Invalid configurations are rejected | `acceptance 7:*` (totals, counts, formats, plans, pool keys, accessibility) + registry typed errors |

## 9. Explicitly out of scope (kept for later prompts)

- Prompt 6 — the real CBT candidate interface (palette, five response states,
  mobile layout): the configuration it reads is now complete.
- Prompt 7 — full session lifecycle (autosave acks, multi-tab guards,
  automatic finalization): the deadline arithmetic it needs, including
  compensatory time, is in place.
- Candidate-facing labelling of platform policies (F-3, Prompt 17 scope).

## 10. Commands

```bash
bun test tests/unit/                          # 177 unit tests
DATABASE_URL=… bun scripts/verify-cbt-data-foundation.ts   # 77 DB checks
python3 docs/cbt/profiles/validate-blueprint-profiles.py   # template invariants
bun run build                                 # production build
```
