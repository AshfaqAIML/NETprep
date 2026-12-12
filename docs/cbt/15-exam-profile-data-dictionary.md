# 15 — Exam Profile Data Dictionary

| | |
|---|---|
| **Document** | NETPrep Unified CBT — Exam Profile Data Dictionary & Configuration Templates |
| **Series** | Phase B — Examination rules verification (Prompt 3) |
| **Schema version documented** | `EXAM_PROFILE_SCHEMA_VERSION = 1` (implementation: `src/lib/exam/types.ts`) |
| **Rule provenance** | Every field below cites the rule IDs of [`13-exam-rule-verification-register.md`](./13-exam-rule-verification-register.md) |

> **Independence statement.** NETPrep is an independent preparation platform, not affiliated with NTA, UGC, the IITs or IISc. Profiles encode the authorities' published rules for practice purposes only.

---

## 1. Purpose and relationship to the implementation

The engine is configuration-driven: a profile is **pure data**; the scoring, delivery, palette and result engines never branch on the exam identity. This dictionary is the normative definition of that data, aligned with:

- The TypeScript contract: `src/lib/exam/types.ts` (`ExamProfile`, `ExamSection`, `MarkingScheme`, …), profile factories in `src/lib/exam/profiles/`, registry in `src/lib/exam/registry.ts`.
- The architecture spec: [`09-exam-profile-specification.md`](./09-exam-profile-specification.md) (this document extends it with the verification layer).
- The verified rulebook: [`12-official-exam-blueprints.md`](./12-official-exam-blueprints.md) (§2 UGC NET, §3 GATE CS, §4 GATE DA).

**Templates produced with this dictionary** (validated, see §7):

| File | Profile code | Pattern |
|---|---|---|
| [`profiles/ugc-net-dec-2026.profile.json`](./profiles/ugc-net-dec-2026.profile.json) | `UGC-NET-DEC-2026` | UGC NET December 2026 (year-2026 UGC NET profile) |
| [`profiles/gate-cs-2027.profile.json`](./profiles/gate-cs-2027.profile.json) | `GATE-CS-2027` | GATE 2027 CS |
| [`profiles/gate-da-2027.profile.json`](./profiles/gate-da-2027.profile.json) | `GATE-DA-2027` | GATE 2027 DA |

---

## 2. Top-level fields

| Field | Type | Constraints | Rules | Notes |
|---|---|---|---|---|
| `schemaVersion` | `int` | `= 1` | — | Bump on breaking shape changes; old attempts keep their version |
| `id` | `string` | kebab-case, stable, unique | — | e.g. `gate-cs-2027`; never reused |
| `code` | `string` | canonical public code | §Doc12-6.2 | `UGC-NET-DEC-2026` (session-qualified because UGC NET runs two cycles/year), `GATE-CS-2027`, `GATE-DA-2027` |
| `family` | enum | `UGC_NET` \| `GATE` | `UG-01` / `GC-01` | Drives nothing in scoring; used for grouping/UI |
| `authority` | enum | `NTA` \| `IIT_MADRAS` | `UG-01` / `GC-01` | Authority of the *cited pattern*, not of NETPrep |
| `name`, `shortName` | `string` | non-empty | — | Display only |
| `subjectCode` | `string \| null` | UGC subject code or GATE paper code | `UG-08`, `GCS-01`, `GDA-01` | `87`, `CS`, `DA` |
| `subjectName` | `string \| null` | — | same | |
| `examYear` | `int` | ≥ 2024 | — | Year the pattern applies to |
| `session` | `string \| null` | e.g. `December` | `UG-31` | UGC NET requires it; GATE is annual (`null`) |
| `version` | semver | immutable once published | §Doc12-6.3 | `1.0.0` first verified issue |
| `status` | enum | `draft` \| `published` \| `retired` | §Doc12-6.3 | Only `published` profiles can start attempts |
| `publishedAt` | ISO date \| null | — | — | Date the profile was published (verification date of its rules) |
| `effectiveFrom` / `effectiveTo` | ISO date \| null | `effectiveTo` closed on retirement | §Doc12-6.3 | |
| `supersedes` | `string \| null` | code of the profile this replaces | `UG-31` | e.g. a corrected UGC profile supersedes the affected version |
| `durationMinutes` | `int` | > 0 | `UG-06`, `GC-04` | 180 for all three profiles |
| `totalQuestions` | `int` | > 0 | `UG-07`, `GC-06` | 150 / 65 / 65 |
| `totalMarks` | `number` | > 0 | `UG-07`, `GC-06` | 300 / 100 / 100 |
| `questionTypes` | enum array | ⊆ `single`,`multiple`,`numeric`; ≥ 1 | `UG-17`, `GC-08` | UGC: `['single']`; GATE: all three |
| `presentationTypes` | enum array | ⊆ `text`,`passage`,`table`,`diagram`,`code`,`mathematical`,`data-interpretation` | — | Presentation never changes scoring |
| `sections` | `ExamSection[]` | tree; see §3 | `UG-03..05`, `GCS-02`, `GDA-02` | |
| `marking` | `MarkingScheme` | see §4 | `UG-09..15`, `GC-12` | |
| `language` | `LanguageConfig` | see §5.1 | `UG-16`, `GC-03` | |
| `navigation` | `NavigationConfig` | see §5.2 | `UG-17..26`, `GC-04`, `GC-14` | |
| `result` | `ResultConfig` | see §5.3 | `UG-33..34`, `GC-22` | |
| `selection` | `SelectionPolicy` | see §5.4 | — | Blueprint-driven paper assembly |
| `instructions` | `string[]` | candidate-facing, factual | — | Must not state platform choices as official rules (Doc 12 §7) |
| `sources` | `SourceReference[]` | see §5.5 | — | Every official claim must be traceable |
| `metadata` | object (optional) | scalar values | — | Profile-specific facts (e.g. `engineeringMathematicsMarks: 13`) |

---

## 3. Sections (`ExamSection`)

Sections form an ordered tree. **Leaf sections hold `questionRules`; group sections hold `children` and aggregate marks.**

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `string` | stable, unique in profile; questions reference it | `paper-1`, `general-aptitude`, `engineering-mathematics` |
| `code` | `string` | short display code | `P1`, `GA`, `EM` |
| `name` | `string` | official component name | "Paper I: General Paper on Teaching & Research Aptitude" |
| `kind` | enum | `paper` \| `general-aptitude` \| `subject` \| `engineering-mathematics` \| `subject-core` \| `custom` | |
| `order` | `int` | 1-based, siblings ordered | Delivery order |
| `questionCount` | `int \| null` | `null` **only** on leaf sections whose official pattern fixes marks but not counts | GATE EM (13 M) and CS core (72 M) are `null` — `GCS-06`; DA subject (55 Q / 85 M) and UGC papers carry explicit counts |
| `marks` | `number` | parent marks = Σ child marks | Invariant V-4 |
| `questionRules` | `QuestionRule[]` | see below; empty on pure groups | |
| `children` | `ExamSection[]` | optional; group semantics | GATE subject group wraps EM + CS core |
| `selection` | `SectionSelection` | optional; difficulty/tag/topic filters for assembly | |
| `timing` | `SectionTiming` | optional | UGC/GATE: no per-section timers (`UG-06`); kept for future exams |
| `language` | `SectionLanguageConfig` | optional per-section override | UGC Paper I/II bilingual; GATE sections English |
| `instructions` | `string[]` | optional | |

**QuestionRule** — `{ responseType, marks, count?, presentationTypes? }`:

- UGC papers: `{ responseType: 'single', marks: 2, count: 50 }` / `count: 100` (`UG-09`).
- GATE GA: `[{single,1,5},{single,2,5}]` (`GC-07`).
- GATE subject leaves: all six rules `{single|multiple|numeric, 1|2}` without `count` — official pattern fixes marks, not per-component counts (`GCS-06`, `GDA-05`).
- `count` (when present across a leaf's rules) must equal the leaf's `questionCount`; Σ(leaf marks × counts) must equal the leaf's `marks` (invariant V-6).

---

## 4. Marking (`MarkingScheme`)

| Field | Type | Allowed values | Rules encoded |
|---|---|---|---|
| `correct` | literal | `full-marks` | +marks for a fully-correct response (`UG-10`, `GC-12`) |
| `incorrect.single` | `NegativeMarkingRule` | `{mode:'none'}` or `{mode:'fraction-of-question-marks', fraction:{numerator,denominator}}` | UGC: `none` (`UG-11`); GATE: `fraction 1/3` (`GC-12`) |
| `incorrect.multiple` | object | `{mode:'none', partialMarking:false, requiresExactMatch:true}` | GATE MSQ exact-combination, no partial (`GC-10`) |
| `incorrect.numeric` | object | `{mode:'none', partialMarking:false}` | NAT no negative, no partial (`GC-11`) |
| `numeric.precision` | `int` 0–6 | default decimal places for NAT comparison | GATE stems may override per question (`GC-11`) |
| `numeric.defaultTolerance` / `toleranceMode` | `number` / enum | default tolerance policy | Platform default `0` / `none`; per-question override allowed — labelled a NETPrep policy (officials don't publish tolerance) |
| `droppedQuestion` | enum | `award-all` \| `award-attempted` \| `none` | **UGC: `award-attempted`** (`UG-15` — +2 only to attempted; see finding F-1). **GATE: `award-all` = platform policy** (rule `GC-26` — not published by the authority) |

**Exact arithmetic.** Negative-marking fractions are stored as `Rational {numerator, denominator}` (e.g. 1/3, 2/3) and evaluated with exact rational arithmetic (`src/lib/exam/fractions.ts`) so totals like 64⅔ are never corrupted by floating point. Rounding to `result.roundingDecimals` happens only at presentation.

**Multi-correct single-select (`UG-13`, `UG-14`).** A `single` question may carry multiple accepted option IDs (erratum handling): award if the candidate's saved option ∈ accepted set; if all options were correct, award to every attempted candidate. These are question-record features; the profile's marking scheme stays as above.

---

## 5. Delivery, language, results, selection, sources

### 5.1 `LanguageConfig`

| Field | UGC NET Dec 2026 | GATE 2027 | Rule |
|---|---|---|---|
| `default` | `en` | `en` | |
| `available` | `['en','hi']` | `['en']` | `UG-16`, `GC-03` |
| `bilingual` | `true` | `false` | |
| `fallback` | `en` (English version final) | `en` | `UG-16(iv)` |
| `note` | English text is authoritative | "GATE papers are administered in English." | |

### 5.2 `NavigationConfig`

| Field | UGC | GATE | Rule |
|---|---|---|---|
| `allowBackwardNavigation` | `true` | `true` | `UG-25`/`UG-26` (free movement between sections/questions at any time); GATE interface `GC-25` (partially verified) |
| `allowSectionSwitching` | `true` | `true` | `UG-25` |
| `allowReviewMarking` | `true` | `true` | `UG-23`; GATE mock behaviour |
| `allowAnswerChange` | `true` | `true` | `UG-24` ("until the timer reaches zero") |
| `autoSubmitOnExpiry` | `true` | `true` | `UG-18` (server timer, auto end); `GC-04` (auto terminate) |
| `sectionLocking` | `none` | `none` | neither exam locks sections |
| `showQuestionPalette` | `true` | `true` | `UG-20`/`UG-26`; GATE palette |
| `showSectionTimer` | `false` | `false` | single shared session timer only |
| `questionOrder` / `optionOrder` | `fixed` | `fixed` | official papers are fixed-order |
| `calculator` | `none` | `virtual` | `UG-38` (no calculator); `GC-14` (virtual scientific only) |

**Palette status model** (engine-level, both families — statuses and evaluation semantics verified for UGC by `UG-20`/`UG-12`; mirrored by the official GATE mocks, `GC-25`): `Not Visited`, `Not Answered`, `Answered`, `Marked for Review`, `Answered & Marked for Review`; only the two "Answered…" states are evaluated. Colour encoding is a NETPrep UI choice (`UG-20` provenance note).

### 5.3 `ResultConfig`

`roundingDecimals: 2`; `clampTotalToZero: false` (per-profile decision; GATE totals may go negative per official marking, UGC has no negatives); `includeSectionBreakdown: true`; `includeQuestionBreakdown: true`; `accuracyBasis: 'attempted'`; `showNegativePenalty`: `true` (GATE) / `false` (UGC). Practice reports must expose recorded responses and the final key, mirroring `UG-40` transparency. Percentile/normalization is **not** computed (single-candidate practice; `GC-27` unverified).

### 5.4 `SelectionPolicy`

`mode: 'blueprint'` (papers are assembled from section questionRules + taxonomy selection), `allowQuestionReuse: false`, `requireVerifiedQuestions: true` (only bank-verified questions — matches the verification culture of this document set), `allowedDifficulties: ['easy','medium','hard']`, `maxQuestionsPerTopic: null`.

### 5.5 `SourceReference`

`{ title, url, authority, documentType: 'information-bulletin'|'pattern'|'syllabus'|'faq'|'other', retrievedAt }` — `retrievedAt` is the ISO date the source was **last verified** (2026-12-12 for this pass). The register (Doc 13 §2) holds the full bibliography incl. publication dates and page references; profile `sources` cite the primary pattern documents.

---

## 6. Versioning semantics (normative)

1. **Year + session pinning.** Profile codes are immutable strings carrying the applicable examination year (and session for UGC NET): `UGC-NET-DEC-2026`, `GATE-CS-2027`, `GATE-DA-2027`. "UGCNET-2026" in the brief ≡ `UGC-NET-DEC-2026` (two cycles per calendar year exist — June and December 2026 bulletins are separate official documents).
2. **Published = immutable.** After `status: 'published'`, rules never change in place. An authority-driven change (or a verified correction, like finding F-1) produces a new `version` (semver: rules correction = minor, structure change = major) with `supersedes` set, and the old profile is retired — never deleted.
3. **Attempts pin versions.** `ExamPaper.profileCode + profileVersion` and stored `ExamSession` references make every historical attempt reproducible: same questions, same rules, same score. Changing examination patterns can therefore never retroactively alter old tests or results.
4. **Rule versions are stored independently** of profiles and questions: rule values (fractions, durations, status semantics, compensatory time) live in the profile *data* + this dictionary's rule citations, and the register (Doc 13) version-stamps each rule's verification. A rule change (e.g. NTA adds negative marking in a future cycle) becomes: new register entry → new profile version → new attempts only.
5. **Compensatory time is a session attribute**, derived from the profile (`+60` minutes for 180-minute sessions, `UG-28`/`GC-19`) and granted per candidate need; it never mutates the profile itself.

---

## 7. Configuration templates and validation

### 7.1 Templates

Three JSON profiles are delivered alongside this dictionary (see §1 table). They follow the TypeScript schema exactly (camelCase, same field order), cite the verified sources with `retrievedAt: "2026-12-12"`, and encode the corrected UGC dropped-question rule (`award-attempted`, finding F-1).

### 7.2 Validation invariants (machine-checked)

The validator `scripts/validate-blueprint-profiles.py` (repo root `scripts/`) enforces, per template:

| # | Invariant | Source of truth |
|---|---|---|
| V-1 | schema/version/identity: `schemaVersion == 1`; `id` kebab-case; `code` matches `^(UGC-NET-(JUN\|DEC)-\d{4}\|GATE-(CS\|DA)-\d{4})$`; `status ∈ {draft, published, retired}`; semver `version` | Doc 15 §2 |
| V-2 | profile totals equal sum of top-level section marks and counts | Doc 15 §2 |
| V-3 | section tree: unique `id`s; `order` sequence per level; leaf sections have ≥ 1 questionRule; group sections have children and empty rules | §3 |
| V-4 | group `marks` = Σ child `marks` (exact) | §3 |
| V-5 | leaf `questionCount` is `null` **only** when allowed (official pattern fixes marks only: GATE EM / CS core) | `GCS-06`, `GDA-05` |
| V-6 | leaf rules reconcile with the leaf's totals in one of three verified constraint modes: **fixed split** (every rule carries `count` ⇒ Σ counts = `questionCount` and Σ count×marks = `marks`); **marks-only** (`questionCount: null`, see V-5); **totals-fixed, split-open** (e.g. DA subject: 55 Q / 85 M fixed, per-rule counts open ⇒ marks must be achievable within [count×min, count×max] rule marks). Mixed counted/uncounted rules on one leaf are rejected as ambiguous | §3; `GCS-06`, `GDA-05` |
| V-7 | marking matches the verified rules: UGC `single.mode == 'none'` and `droppedQuestion == 'award-attempted'`; GATE fractions exactly 1/3 & 2/3 on `single`, `none` on multiple/numeric, `partialMarking == false`, `requiresExactMatch == true`, `droppedQuestion == 'award-all'` (policy) | `UG-11`, `UG-15`, `GC-12`, `GC-10` |
| V-8 | language: UGC `available == ['en','hi']`, bilingual, fallback `en`; GATE `available == ['en']` | `UG-16`, `GC-03` |
| V-9 | navigation: all three profiles — backward nav, section switching, review marking, answer change, auto-submit, palette on, no section timers, fixed orders; calculator `none` (UGC) / `virtual` (GATE) | `UG-17..26`, `GC-04`, `GC-14` |
| V-10 | expected pattern fingerprints: UGC 180/150/300 with P1 50/100 + P2 100/200; GATE 180/65/100 with GA 10/15 (5×1+5×2), subject 55/85; GATE-CS EM 13 + core 72; GATE-DA subject 85 in one leaf | `UG-03..07`, `GC-06`, `GC-07`, `GCS-02`, `GDA-02` |
| V-11 | sources: ≥ 2 entries, official authority, ISO `retrievedAt`, resolvable URL patterns | §5.5 |
| V-12 | instructions non-empty; no placeholder markers (`TODO`, `XXX`, `【`); every instruction traceable to a rule (spot-checked manually) | Doc 12 |

### 7.3 Adoption path (after review)

1. Review this blueprint set (Prompt 3 gate: **no frontend implementation until then**).
2. Apply finding F-1 to the TypeScript profile factories (`common.ts` — `ugcMarking().droppedQuestion`), aligning code with the corrected templates.
3. Treat the JSON templates as the canonical interchange for future profile authoring (registry import) and for standalone deployments; the DB `ExamProfile/ExamProfileVersion` records (Doc 07) mirror the same fields.
