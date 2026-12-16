# 37 · AI-assisted adaptive practice engine (Prompt 25)

Extend the completed CBT platform with an intelligent practice and
recommendation system that uses candidate performance data to recommend
relevant practice — never to modify official examination scoring.

## 1 · Scope rules

- **Formative only.** Adaptive practice never touches `ExamAttempt` rows,
  examination blueprints, the scoring engine or stored results. The
  end-to-end harness pins this: official attempt counts stay at zero across
  every practice flow, and fixture questions are byte-identical before and
  after the full run.
- **No separate identity system.** Practice sessions are keyed by the same
  candidate identity (`getCbtIdentity`) as every other candidate-facing CBT
  surface. Adaptive answers are additionally mirrored into the legacy
  `Attempt` history so the classic practice view's "revision" mode sees them.
- **Official mocks untouched.** Full-length mocks keep running from their
  fixed examination blueprints; the adaptive engine only selects practice
  sets.

## 2 · Data model (migration `20261216044413_adaptive_practice_engine`)

| Model | Purpose |
| --- | --- |
| `PracticeSession` | Block-adaptive session: `focusJson` (engine snapshot frozen at start), `setJson` (served blocks; answer keys never stored), `resultsJson` (per-item outcomes), `summaryJson` (finish summary). |
| `RevisionSchedule` | One row per candidate per normalized topic key; SM-2 state (`easiness`, `intervalDays`, `repetitions`, `dueAt`, `reviewCount`). |
| `AiExplanation` | One cached AI-assisted explanation per question, with `generator` (template / llm), verbatim `provenanceJson`, and review status (`unreviewed / approved / flagged`). |

## 3 · Architecture

- `src/lib/cbt/adaptive/engine.ts` — pure functions: proficiency, gap
  detection, SM-2, recommendation, block planning/adaptation, seeded
  shuffle. No database access.
- `src/lib/cbt/adaptive/grading.ts` — formative grading of single / MSQ /
  NAT items against the live verified bank row (the key is an input, never
  an output).
- `src/lib/cbt/adaptive/insights.ts` — read-model assembly: folds three
  history sources (release-gated CBT result snapshots via `releaseStates`,
  legacy attempts, completed practice sessions) into one event stream and
  runs the engine over it.
- `src/lib/cbt/adaptive/session.ts` — the session lifecycle: start (plan
  blocks, select block 1), answer (immediate feedback + legacy mirroring),
  next (within-session difficulty re-target), finish (summary + SM-2
  schedule updates + planner-visible `StudySession` row), abandon.
- `src/lib/cbt/adaptive/ai-explanation.ts` — explanation service (template
  default, optional LLM via `PRACTICE_LLM_ENDPOINT`), caching, flagging.

## 4 · The algorithm

**Proficiency (0–100)** per topic = difficulty-weighted, recency-decayed
accuracy (half-life 30 days; easy 0.8 / medium 1.0 / hard 1.25; partial
counts half), minus up to 10 points for slow-but-right answers. Levels:
beginner <40, developing <60, proficient <80, strong ≥80. Topics with
fewer than two delivered questions are not judged.

**Conceptual gaps** explain *why* a topic is weak: `low-accuracy` (<50%,
severity 3 under 35%), `slow-unstable` (50–75% but ~1.5× the candidate's
global average time), `misconception` (≥2 quick wrong answers),
`unattempted` (≥40% left unanswered) and `stale` (overdue spaced revision on
a previously strong topic).

**Recommendation stack** (next session): overdue revisions first, then
severity-3 gaps, then the weakest topics, then developing ones — target
difficulty from the chosen topics' mean proficiency (<40 easy, <65 medium,
else hard), size 10, with an explicit cold-start fallback.

**Block adaptation:** size 6 → 2 blocks, 10 → 3, 20 → 4. Block 1 opens at
the target difficulty; after each block, ≥70% accuracy steps up, ≤40% steps
down, otherwise hold. Previously-missed questions are re-served first
(retry bias, max 2 per block), the rest are deterministically shuffled and
recently-served questions are excluded.

**Spaced revision:** the classic SM-2 ladder at topic level (quality 0–5
mapped from outcome + response time; interval 1 → 6 → interval×easiness,
capped 60 days; EF clamped 1.3–2.5).

## 5 · API surface

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/practice/insights` | GET | Proficiency, weak topics, gaps, schedule, trend, recommendation, safeguard notes. |
| `/api/practice/sessions` | POST | Start a session (`focus`, `family`, `size`, `topicKeys`). |
| `/api/practice/sessions/[id]` | GET | Re-read (resume), ownership enforced. |
| `/api/practice/sessions/[id]/answer` | POST | Commit one answer, receive immediate formative feedback. |
| `/api/practice/sessions/[id]/next` | POST | Serve the next block at the adapted difficulty. |
| `/api/practice/sessions/[id]/finish` | POST | Finish or abandon; returns the summary; applies SM-2 updates. |
| `/api/practice/explanations/[questionId]` | GET | AI-assisted explanation, explicitly labelled. |
| `/api/practice/explanations/[questionId]/flag` | POST | Flag a questionable explanation for human review. |

All POST routes are wrapped in the Prompt-19 `guardRequest` security layer
(CSRF/origin enforcement, rate limiting, audit events); every route uses
`withHttpMetrics` labels under `cbt.practice.*`.

## 6 · UI integration

- **Smart Practice view** (`adaptive-practice`, nav: Practice group):
  insights dashboard (recommendation, weak topics, gaps, schedule, trend,
  proficiency table) and the block-adaptive runner with per-answer feedback,
  difficulty badges, AI-assisted explanations (clearly labelled, flaggable)
  and the closing summary.
- **Study dashboard** (`dashboard-view.tsx`) and **CBT exam dashboard**
  (`exam-dashboard-view.tsx`) embed the compact `AdaptiveInsightsPanel` —
  smart practice is discoverable inside the existing study flow, not a
  separate silo.
- The panel degrades to nothing on error so it can never break the host
  dashboard.

## 7 · AI safeguards (Prompt 25 requirements → enforcement)

| Requirement | Enforcement |
| --- | --- |
| Never invent PYQ provenance | Provenance fields are copied verbatim from the verified row into `provenanceJson` / the payload; the template synthesizes no source claims. The harness pins the PYQ year copied verbatim. |
| Never replace verified answer keys | The explanation module is read-only on `Question`; the key is an input to generation. Bank rows are byte-identical before/after the run. |
| Never auto-publish AI questions | The engine generates no questions at all — selection only draws from `status: 'published'` rows. |
| Clearly identify AI-generated explanations | Every payload carries `origin`, `reviewStatus` and a fixed disclaimer; the UI renders an explicit "AI-assisted explanation" badge. |
| Preserve original question content | Practice never writes to `Question`; fixtures and bank rows are snapshot-compared in the harness. |
| Human review for questionable answers | A candidate flag flips the cached explanation to `flagged` (withheld from candidates) and files a `QuestionDefectReport` into the existing Prompt-16/21 review queue. |

## 8 · Verification

```
bun test tests/unit/adaptive-engine.test.ts     # 27/27 pure-engine checks
bun test tests/unit/                           # 546/547 with pinned DATABASE_URL
bun scripts/verify-adaptive-practice.ts        # 74/74 end-to-end checks
npx tsc --noEmit                               # src/ clean (scripts/ have pre-existing Bun-typing debt)
npx eslint <new files>                         # clean
bun run build                                  # compiles; all routes present
```

The single unit failure (`same-origin enforcement > same-origin POST
passes`) is environment-dependent: the sandbox shell does not export
`APP_ORIGIN=http://localhost:3000` for that test; it is unrelated to this
module and unchanged by it.

## 9 · Honest limitations

- The default explanation generator is the deterministic template engine;
  it quotes the editorial explanation verbatim and adds structural
  guidance — it does not produce novel pedagogy. An operator can opt into a
  real LLM via `PRACTICE_LLM_ENDPOINT` (3-second timeout, template fallback
  on any failure); both paths are labelled identically.
- Within-session adaptation happens between blocks (not per item), which
  keeps delivery auditable and answers idempotent.
- `AiExplanation.approved` is a future admin action; today the review loop is
  candidate flag → defect report → existing admin review queue, and flagged
  explanations stay withheld.
- Practice grading re-reads the live bank row at answer time, so a bank
  correction applies immediately to practice (historical CBT results are
  unaffected — they read frozen snapshots).
