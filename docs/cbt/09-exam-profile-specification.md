# 09 — Exam Profile Specification (Configuration-Driven Patterns)

**Scope:** The complete, versioned configuration format that describes *any* examination pattern for the Unified CBT engine. This is the contract that makes "never hardcode a single examination's rules" enforceable: the engine (`src/lib/exam/**`) consumes only this structure.

**Status of the format:** The profile schema below is **v2** — it is the shipped v1 schema (already implemented in `src/lib/exam/types.ts`, validated by `schema.ts` + `validate.ts`) plus the additive fields required by the architecture brief: partial marking configuration, accessibility & compensatory time, and explicit calculator/navigation restrictions per section. Every v1 field keeps its name and semantics; every v2 addition is optional with defaults equal to today's behaviour (backward compatible by construction).

---

## 1. Profile identity and lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft: admin creates / seed sync
    draft --> draft: replace (validated)
    draft --> published: publish (immutable from now)
    published --> retired: retire (effectiveTo set)
    retired --> [*]
    note right of published
        Attempts pin code + version.
        Delivered papers freeze the full
        rules inside paperJson, so results
        never change when profiles evolve.
    end note
```

| Lifecycle rule | Enforcement |
|---|---|
| `draft` may be replaced (`{ replace: true }`); `published`/`retired` are immutable | `ExamProfileRegistry.register` (existing) + `ExamProfileRecord` service layer |
| `resolve(code, { at })` returns the newest published version inside its effective window | Registry semantics (existing), backed by `ExamProfileRecord` (07 §4) |
| `supersedes: "<code>@<version>"` links a successor to the pattern it replaces | Validation requires the referenced version to exist and be retired/older |
| Checksum (`sha256` of canonical JSON) stored with each record | Audit + tamper detection |
| Every transition writes `ExamAuditEvent` | 07 §5 |

## 2. Top-level structure (v2)

```ts
export interface ExamProfile {
  /* — identity & version (v1) — */
  schemaVersion: number            // 2
  id: string                       // 'gate-cs-2027'
  code: string                     // 'GATE-CS-2027' — the stable public code
  family: ExamFamily               // 'UGC_NET' | 'GATE' | ...future families
  authority: ExamAuthority         // 'NTA' | 'IIT_MADRAS' | ...
  name: string; shortName: string
  subjectCode: string | null       // '87' | 'CS' | 'DA' | null (cross-subject)
  subjectName: string | null
  examYear: number                  // 2027
  session: string | null            // 'June' | 'December' | null
  version: string                   // semver '1.0.0'
  status: 'draft' | 'published' | 'retired'
  publishedAt: string | null
  effectiveFrom: string | null
  effectiveTo: string | null
  supersedes: string | null
  /* — pattern core (v1) — */
  durationMinutes: number          // 180
  totalQuestions: number           // 65
  totalMarks: number                // 100
  questionTypes: ResponseType[]            // ['single','multiple','numeric']
  presentationTypes: QuestionPresentationType[]
  sections: ExamSection[]          // ordered tree, see §3
  marking: MarkingScheme           // see §4
  language: LanguageConfig         // see §5
  navigation: NavigationConfig     // see §6
  result: ResultConfig             // see §7
  selection: SelectionPolicy       // see §8
  instructions: string[]           // candidate-facing instruction lines
  sources: SourceReference[]       // official pattern citations + retrievedAt
  metadata?: Record<string, string | number | boolean | null>
    // v2 conventions: metadata.bankCodes?: string[]
    //                 metadata.practiceUnit?: string   (unit-practice profiles)
    //                 metadata.officialPattern / standalonePractice flags (existing)
  /* — v2 additions — */
  accessibility: AccessibilityConfig   // see §5b — defaults preserve v1 behaviour
}
```

## 3. Sections (tree, ordering, selection rules, formats, marks)

```ts
export interface ExamSection {
  id: string            // 'general-aptitude'
  code: string          // 'GA'
  name: string
  kind: SectionKind     // paper | general-aptitude | subject | engineering-mathematics | subject-core | custom
  order: number         // global ordering
  questionCount: number | null   // null only for marks-only leaves (e.g. GATE EM)
  marks: number                  // parent marks must equal sum(children) — validated
  questionRules: QuestionRule[]  // per-rule response format, marks, count, presentation constraint
  children?: ExamSection[]      // nesting (UGC Paper I → units? not used today; GATE subject group → EM + CS)
  selection?: SectionSelection   // difficulty split, tag/topic filters, max-per-topic
  timing?: SectionTiming         // durationMinutes, lockAfterExpiry — §6
  language?: SectionLanguageConfig // per-section override (P1 bilingual, P2 English)
  instructions?: string[]
}

export interface QuestionRule {
  responseType: ResponseType          // 'single' | 'multiple' | 'numeric'
  marks: number                       // marks per question for this rule
  count?: number                      // fixed count; omit for marks-only rules
  presentationTypes?: QuestionPresentationType[]  // allowed presentation formats
}
```

**Validation (existing, `validate.ts`):** leaf sums must equal parent marks; resolved question counts must equal `totalQuestions`; resolved marks must equal `totalMarks`; question rules must cover the section count; marks-only leaves must not declare counts; section ids unique; ordering consistent.

## 4. Marking and evaluation rules

```ts
export interface MarkingScheme {
  correct: 'full-marks'
  incorrect: {
    single: NegativeMarkingRule
      // { mode:'none' }  or  { mode:'fraction-of-question-marks', fraction: Rational }  // 1/3, 2/3
    multiple: MultipleMarkingRule     // §4.3 — v2 configurable (was hardcoded)
    numeric:  { mode: 'none'; partialMarking: false }   // NAT never carries negative marking in supported patterns; kept configurable-by-type
  }
  numeric: NumericMarkingConfig       // §4.2
  droppedQuestion: 'award-all' | 'award-attempted' | 'none'
}

export interface MultipleMarkingRule /* v2 */ {
  partialMarkingPolicy: 'none' | 'exact' | 'per-option'   // default 'exact' ≡ v1 behaviour
  requiresExactMatch: boolean                            // true for 'exact'
  perOptionCredit?: { correctSelected: number; incorrectSelected: number }  // 'per-option' schemes for future exams
}

export interface NumericMarkingConfig {
  precision: number        // 0–6 decimal places used when comparing
  defaultTolerance: number
  toleranceMode: 'absolute' | 'relative' | 'none'   // per-question override via Question.numericTolerance*
}
```

### 4.1 Single-correct MCQ
Full marks correct; incorrect applies `single` rule. GATE expresses `fraction-of-question-marks: 1/3` (→ −1/3 for 1-mark, −2/3 for 2-mark, computed with exact rationals in `fractions.ts`).

### 4.2 Numeric (NAT)
Answer stored as a value; evaluated as: round candidate input to `precision`, compare with per-question tolerance or profile default (`absolute`/`relative`/`none`). No negative marking (configurable type-level default stays `none`).

### 4.3 Multiple-select (MSQ)
- `'exact'` (default, used by GATE): full marks only for the exact correct combination; no partial credit. (`requiresExactMatch: true`)
- `'per-option'`: for examinations whose official rules grant partial credit (e.g. some institutional patterns) — `correctSelected` credit per correctly-chosen option, `incorrectSelected` penalty per wrong choice, floor at 0 for the question. **The shipped UGC/GATE profiles do not use this; it exists so future official patterns need no engine change.**

### 4.4 Dropped questions
If a question is found ambiguous post-delivery (status `dropped` in the frozen paper): `award-all` grants everyone full marks; `award-attempted` grants those who attempted; `none` ignores it. Existing outcome labels: `dropped-bonus`, `dropped`.

### 4.5 Totals
`result.clampTotalToZero` clamps the **total only**; section scores remain signed (additive breakdown). Exact rational mirrors always computed (`result.exact`).

## 5. Language settings

```ts
export interface LanguageConfig {
  default: ExamLanguage            // 'en' | 'hi'
  available: ExamLanguage[]
  bilingual: boolean
  fallback: ExamLanguage          // per-question fallback when a reviewed translation is missing
  note?: string                   // e.g. 'Paper II subject 87 is English-only by official rule'
}
// Per-section override: SectionLanguageConfig { default, available }
```

Delivery rule (existing): only `QuestionTranslation` rows with `status:'reviewed'` are used; missing translation → authoritative English fallback; mathematical notation/code never machine-translated.

## 5b. Accessibility & compensatory time (v2 addition)

```ts
export interface AccessibilityConfig {
  allowCompensatoryTime: boolean          // false ⇒ accommodations never extend this exam's clock
  compensatoryTimePolicy: 'percent' | 'minutes' | 'both'
  maxCompensatoryPct: number              // guardrail, e.g. 50 (%)
  screenReaderCompatible: boolean         // runner exposes aria labelling + keyboard-only mode
  highContrastMode: boolean
  fontScaling: 'fixed' | 'candidate'       // candidate-controlled zoom persisted in reader prefs
  extraTimeBreaks: number                 // scheduled breaks for long accommodations (0 = none)
  declaredInInstructions: boolean         // official rule text must mention the accommodation policy
}
```

**Semantics.** The profile declares what the exam *permits*; `CandidateAccommodation` rows (07 §6) declare what a specific candidate was *granted*. `startAttempt` computes `durationSec = durationMinutes × (1 + pct/100) + minutes` bounded by `maxCompensatoryPct`, records the applied set in `ExamAttempt.accommodationApplied` (new column), and the runner displays base vs compensatory time separately. No accommodation can change sections, marking or scoring — only the clock.

## 6. Navigation and calculator restrictions

```ts
export interface NavigationConfig {
  allowBackwardNavigation: boolean
  allowSectionSwitching: boolean
  allowReviewMarking: boolean
  allowAnswerChange: boolean
  autoSubmitOnExpiry: boolean
  sectionLocking: 'none' | 'sequential'       // unlock one section at a time
  showQuestionPalette: boolean
  showSectionTimer: boolean
  questionOrder: 'fixed' | 'randomized'        // applied at snapshot time; seed recorded in snapshot
  optionOrder: 'fixed' | 'randomized'
  calculator: 'none' | 'virtual'               // virtual calculator available (GATE) or not
}

export interface SectionTiming {
  durationMinutes: number | null
  lockAfterExpiry: boolean                     // §6 enforcement point (server-side write guard)
}
```

Server enforcement: `saveAttempt` rejects writes into sections locked by `SectionTiming` (`EXAM_INTEGRITY` 409); palette visibility, section switching and answer-change rules are enforced by the runner *and* mirrored server-side where they affect state (position writes).

## 7. Result and scoring rules

```ts
export interface ResultConfig {
  roundingDecimals: number                  // 2
  clampTotalToZero: boolean                // true (GATE), UGC unaffected (no negatives)
  includeSectionBreakdown: boolean
  includeQuestionBreakdown: boolean
  accuracyBasis: 'attempted' | 'total'
  showNegativePenalty: boolean
}
```

Result generation is always server-side from the frozen paper (`buildResult`, `resultJson`) — see 08 §3 E8.

## 8. Question selection rules

```ts
export interface SelectionPolicy {
  mode: 'blueprint'            // deterministic engine selector (today) — registered strategies may extend
  allowQuestionReuse: boolean  // across attempts of the same profile
  requireVerifiedQuestions: boolean
  allowedDifficulties: Difficulty[]
  maxQuestionsPerTopic: number | null
}
// Per-section refinement:
export interface SectionSelection {
  difficulty?: Partial<Record<Difficulty, number>>
  tags?: string[]
  topicIds?: string[]
  maxQuestionsPerTopic?: number | null
}
```

The selector (`selection.ts`) is deterministic for a given pool state (verified-first, difficulty-ranked, round-robin by topic) — an attempt is reproducible from `paperJson` regardless of later bank edits.

## 9. Validation pipeline (enforced for every profile, seed or admin)

```mermaid
flowchart LR
    JSON[Profile JSON<br/>draft or seed] --> Z[Zod structural<br/>schema.ts]
    Z --> SEM[Semantic validate.ts<br/>totals · section tree · marks · languages · sources]
    SEM --> REG{Registry / DB write}
    REG -->|draft| STORE[ExamProfileRecord draft<br/>replaceable]
    REG -->|publish| FROZEN[immutable record<br/>+ checksum + audit event]
    FROZEN --> RESOLVE[resolve code at time T<br/>for catalogue & attempts]
    STORE -->|publish request| SEM
```

Rejections carry structured issues (`{ path, code, message }` — the engine's `ValidationIssue`), surfaced by A2/A3 endpoints (08 §5). `bun run exam:verify` runs the same validators over all shipped profiles — it remains the gate for any new pattern.

## 10. The three supported examinations (target profile inventory)

| Field | `UGC-NET-DEC-2026` (combined) | `UGC-NET-DEC-2026-P1` | `UGC-NET-DEC-2026-P2-CS` | `GATE-CS-2027` | `GATE-DA-2027` |
|---|---|---|---|---|---|
| Family / authority | UGC_NET / NTA | UGC_NET / NTA | UGC_NET / NTA | GATE / IIT_MADRAS | GATE / IIT_MADRAS |
| Duration | 180 min (single session, no break) | 180 min* | 180 min* | 180 min | 180 min |
| Questions / marks | 150 / 300 | 50 / 100 | 100 / 200 | 65 / 100 | 65 / 100 |
| Sections | paper-1 (50×2), paper-2 (100×2) | paper-1 | paper-2 (subject 87) | GA 10/15 + subject 55/85 (EM 13 marks marks-only leaf, CS 72 marks) | GA 10/15 + DS&AI 55/85 |
| Formats | single only | single | single | single, multiple, numeric | single, multiple, numeric |
| Negative marking | none | none | none | MCQ −1/3 (1-mark), −2/3 (2-mark); MSQ/NAT none | same as CS |
| Partial marking (MSQ) | `'exact'` (n/a) | n/a | n/a | `partialMarkingPolicy:'exact'` | `'exact'` |
| NAT tolerance | default 0 / absolute (unused) | n/a | n/a | precision 2, tolerance 0.01 default, per-question override | same |
| Language | bilingual (en+hi), P1 bilingual / P2 en | en+hi | en only | en | en |
| Navigation | palette, review marking, backward nav, auto-submit | same | same | backward nav, section switching, palette, virtual calculator | same |
| Calculator | none | none | none | virtual | virtual |
| Accessibility (v2 defaults) | `allowCompensatoryTime: true`, pct guardrail | same | same | `allowCompensatoryTime: true` | same |
| Selection | blueprint, verified-first, round-robin | same | same | same + GA/EM/CS pool split by `gateSection` | same + DS pool |
| Banks (metadata) | `ugc-net-original` | same | same | `gate-general-aptitude`, `gate-cs-original` | `gate-general-aptitude`, `gate-da-original` |

\* Standalone-paper profiles are derived practice patterns: the bulletin defines one combined 180-minute session, so these keep official paper totals with the full session duration — recorded in `metadata` (`standalonePractice: true`), matching the shipped behaviour.

Unit-practice profiles (`UGC-NET-P1-U01`…`P2-U10`, 20 shipped) follow the same format with `metadata.practiceUnit` and proportional durations.

## 11. Adding a future examination — runbook (no engine changes)

1. Author the pattern: copy a profile object, adjust identity/sections/marking/navigation/accessibility; cite official sources with `retrievedAt`.
2. `bun run exam:verify` — structural + semantic validation must pass (this is the same gate as `exam-config.test.ts`).
3. Create/assign the question bank(s) (`content/<bank>/` + `QuestionBank` records) and author content to the availability thresholds.
4. Dry-run assembly: `POST /api/exams/admin/dry-run` (or `bun run exam:verify:cbt`) — the paper must assemble and all-correct-score to `totalMarks`.
5. Publish the profile (A3) → catalogue availability turns green when content suffices.
6. Zero engine commits, unless the pattern needs a genuinely new *generic* concept (e.g. a new response format) — which is a versioned engine change with tests, never an exam-specific branch.

## 12. Auditability requirements (per brief: "versioned and auditable")

- Every profile version is immutable after publish and checksummed; `ExamProfileRecord` history is queryable (`versions(code)`).
- Attempts freeze `profileCode + profileVersion` **and** the complete rules inside `paperJson` — a result can always be explained from the attempt alone.
- Publish/retire/replace events land in `ExamAuditEvent` with actor, payload diff (keys, no answers) and timestamp.
- Seeds are idempotent and checksum-stable: re-running the seed sync must produce byte-identical profile JSON or it fails loudly.
