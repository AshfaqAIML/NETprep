# 27 — CBT Candidate Dashboard and History (Prompt 15)

**Status:** Complete · **Verified:** 2026-12-15 · **Scope:** candidate-facing read model + UI

Prompt 15 (from `CBT NET & GATE.pdf`, pp. 41–42) required a complete
candidate examination dashboard integrated with the existing CS Prep
account system, with fifteen dashboard modules, a fixed examination-card
contract, result history that survives later bank edits, and ownership
guarantees. This report documents the implementation, the invariants it
enforces, and how each was verified.

---

## 1. What was built

### 1.1 Read model — `src/lib/cbt/dashboard.ts`

A strict, ownership-scoped projection of the candidate's own
`ExamAttempt` rows. Design decisions:

| Decision | Rationale |
| --- | --- |
| **History from stored snapshots only.** Every historical figure is computed from `resultJson` over the frozen `paperJson` captured at attempt start / submission time. | Prompt requirement: *"Store historical results independently of subsequent question-bank edits."* Verified by rewriting a delivered question in the live bank and confirming the dashboard's scores, percent and explanations do not move. |
| **Release gate applied per row.** Managed attempts (Prompt 14) pass `isResultReleased` before any score, percent or accuracy is exposed; with a `manual` policy the row carries `resultPendingReason` and `resultAvailable: false`. Profile attempts are trivially released. | The dashboard must honour "permitted result details" — it must not become a leak path around the release policy. |
| **No new accounts.** The model takes the same `CbtIdentity` (`getCbtIdentity`) that attempts use — session user id or the shared demo user. Every query filters by that id. | Prompt requirement: reuse the existing account system; never create a second registration for CBT candidates. |
| **Lazy expiry first.** `listActiveAttempts` runs before history reads, so expired live rows finalize (Prompt 7) exactly as in the interactive path. | The dashboard must agree with what the runner/result screens would show. |
| **Scan limits, not unbounded reads.** `ROW_SCAN_LIMIT = 200` attempts scanned per load; `historyTotal` reflects the true count and `historyTruncated` tells the UI to paginate. | Pathological accounts cannot generate unbounded payloads. |

### 1.2 Pure analytics — `src/lib/cbt/dashboard-analytics.ts`

Database-free aggregation over `(historyEntry, storedResult)` pairs, so the
arithmetic is unit-testable and provably bank-free:

- `trendPoints` / `improvement` — chronological score% and accuracy% per
  submitted attempt; improvement in percentage points, latest-vs-first and
  second-half-vs-first-half.
- `subjectPerformance` — official papers and syllabus units rolled up from
  the stored `papers[]` / `units[]` snapshot rows (strongest = highest
  percent, weakest = lowest).
- `topicPerformance` — per-topic outcome buckets with `topic → unit →
  syllabus unit` label fallbacks so GATE papers (bank topics, no UGC unit
  tree) still aggregate.
- `typePerformance` — MCQ / MSQ / NAT outcomes; partial marks count as
  partial success, consistent with the topic rollup.
- `timeManagement` — average seconds per question and per outcome, average
  share of the duration used, slowest topic, and human indicators
  ("you spend noticeably longer on questions you get wrong…").
- `revisionRecommendations` — weakest topics the candidate has actually
  engaged with (≥3 delivered, ≥1 answered, accuracy < 70%), high priority
  below 50%, medium below 70%.

### 1.3 API — three new routes

| Route | Purpose |
| --- | --- |
| `GET /api/exams/dashboard` | The full payload: summary, available/upcoming cards, resumable sessions, saved registrations, latest scores, attempted exams, history page, trends, subjects, topics, question types, time management, recommendations. |
| `GET /api/exams/history?limit=&offset=` | Paginated chronological history for the history browser. |
| `GET /api/exams/history/[id]` | One historical attempt with permitted result details — ownership-checked (404 for other users' rows) and release-gated. |

All routes use `getCbtIdentity()` + `cbtErrorResponse`, exactly like the
existing attempt endpoints.

### 1.4 UI — `src/components/views/exam-dashboard-view.tsx`

A responsive (mobile / tablet / desktop grid) view reachable from the
header ("Exam Dashboard", desktop + mobile nav) containing every prompt
module:

- Summary strip: attempts, average / best / latest score, average
  accuracy, total time in exams, average share of duration used.
- **Saved examinations**: resumable live sessions (with a live pulse dot,
  answered counts and remaining minutes) and registered future
  examinations (window, attempt limit, release policy).
- **Available examinations** + **Upcoming mock tests**: every card shows
  title, exam family, duration, question count, maximum marks, question
  formats (MCQ/MSQ/NAT), attempt eligibility (`used/limit` for managed
  exams, unlimited for profiles), availability and previous attempt status
  (count + best percent), with start / resume / register actions.
- **Programme grouping** (post-Prompt-25 hotfix, user-driven): the card
  wall is no longer flat. A three-tab programme selector — **UGC NET**,
  **GATE CS & IT**, **GATE DS & AI**, each with a live count badge —
  scopes the available and upcoming grids. Inside a programme the cards
  separate into *Curated mock tests* (admin-built), *Full-length papers*
  (profile papers, full `ExamCard`), and two collapsible
  *unit-wise practice* sections (Paper I / Paper II) rendering compact
  unit rows (unit number, name, `Q · marks · minutes`, previous attempts,
  start / reattempt / resume / register). Classification is client-side
  from the existing payload (family + code + subjectName + unit-practice
  metadata); unclassifiable cards fall to an *Other examinations* section
  instead of disappearing. Verified at 1280 px and 375 px
  (`docs/cbt/qa/evidence/hotfix-dashboard-grouped*.png`).
- **Score and accuracy trends**: recharts line chart (score% solid,
  accuracy% dashed) with improvement badges.
- **Latest scores** and **Previously attempted examinations** with
  best/latest percent and open / resume actions.
- **Strongest / weakest subjects** with accuracy bars.
- **Topic-wise performance** table (weakest first) and
  **Question-type performance** cards.
- **Time management**: pacing cards plus the indicator list.
- **Recommended revision**: priority-tinted cards.
- **Examination history**: paginated rows; `View result` opens the
  existing `exam-result` view (full permitted analysis), `Resume` re-enters
  the runner.

The CBT origin mechanism gained an `'exam-dashboard'` origin so every
"back" button inside the exam shell (instructions, runner, result)
returns to the dashboard, and the result screen's back label names it.

### 1.5 Client + routing wiring

`api.examDashboard` / `api.examHistory` / `api.examHistoryAttempt` in
`src/lib/api.ts`; `exam-dashboard` view key in the store, the page router,
and the header navigation (Personal group + desktop primary row).

---

## 2. Contract guarantees

1. **Identity** — the dashboard echoes the candidate from the same
   identity resolver as attempts; no CBT-specific accounts exist.
2. **Ownership** — all queries filter by the authenticated user id;
   `getHistoryAttempt` returns 404 for another user's rows (verified for
   user B against user A's attempts, in both list and single-read paths).
3. **History immutability** — verified by rewriting a delivered bank
   question's text, correct answer and explanation after submission; the
   dashboard's score, percent and the historical explanation remained
   frozen at submission time (restored afterwards).
4. **Release gating** — a managed `manual`-release attempt shows
   `resultAvailable: false`, null scores, a pending reason, and stays out
   of the trend chart; after the administrator release, scores appear and
   the attempt joins the trend.
5. **Consistency** — history score / maxMarks / percent / accuracy equal
   the stored `CbtResult` totals exactly; the summary is the mean / max of
   the same rows; the standalone history reader returns the same result as
   the live result endpoint.

---

## 3. Verification

```
bun test tests/unit/cbt-dashboard.test.ts   # 10/10 pure analytics
bun test tests/unit/                        # 399 pass / 0 fail
bun scripts/verify-cbt-dashboard.ts         # 79/79 end-to-end checks
bun scripts/verify-cbt-flow.ts              # 82 passed (regression)
bun scripts/verify-cbt-session.ts           # 38 passed (regression)
bun scripts/verify-exam-builder.ts          # 75/75 (regression)
bun scripts/verify-qbank-admin.ts           # 42 passed (regression)
npx tsc --noEmit                            # src/ clean
npx eslint <changed files>                  # clean
bun run build                               # compiled, routes present
```

The end-to-end script covers: the empty-account dashboard; a live attempt
(resumable, score-free); post-submission entry/result/summary agreement;
two-attempt trends, grouping and improvement maths; ownership (user B);
bank-edit immutability; the managed manual-release gate and its lifting;
registration for a future exam surfacing under "saved" (and not for
other users); and history pagination.

All artefacts created by the verifier are deleted before it exits.

---

## 4. Not claimed

- No per-question adaptive analytics (CAT-style) — the platform delivers
  frozen papers by design (see `docs/cbt/26-exam-builder.md`); the
  dashboard's trends therefore compare whole papers.
- "Saved examinations" is implemented as live-resumable sessions plus
  registrations for future windows — there is no partial-draft exam state
  by design (responses save continuously during a live session).
- Percentile / rank comparisons against other candidates are not part of
  Prompt 15 and are not shown; every figure is self-referential.
