# 02 — Existing Examination Capabilities

**Scope:** Everything in CS Prep that touches questioning, testing, examination delivery, scoring, and exam analytics, as verified in source. Three distinct generations of exam functionality coexist:

1. **Practice engine** (per-question MCQ drilling with immediate feedback) — fully working, live.
2. **Legacy mock-test engine** (`MockTest*` models, client-timed) — working, live, deliberately left untouched.
3. **CBT examination engine** (`src/lib/exam` + `src/lib/cbt` + `ExamAttempt`) — the newest system, code-complete and locally verified, **but non-operational on the live deployment** (500).

---

## 1. Practice engine (legacy, working)

- **API:** `GET /api/questions` with filters (subject, unit, topicId, difficulty, pyq, sourceType, year, `mode: practice|exam|revision|weak`, limit); `POST /api/questions/attempt`; `GET /api/questions/[id]/history`.
- **Behaviour:** `POST /api/questions/attempt` writes an `Attempt` row (`userId` defaults `'demo-user'`, `selectedAnswer` A–D, `isCorrect` vs `correctAnswer`, `timeSpentSec`, `mode`) and returns correctness + `correctAnswer` + explanation immediately. Four practice modes are surfaced in `practice-view.tsx` (Practice / Exam / Revision / Weak Areas), with keyboard navigation and a live timer (worklog).
- **Limitations:** single-correct MCQ only; scoring is binary; no sections; no marks/negative marking; correctness is revealed immediately even in "exam" mode (the mode only changes client behaviour); demo-user identity.

## 2. Legacy mock-test engine (working, architecturally superseded)

- **Models:** `MockTest` (slug, subjectId, paper I|II|full, durationMin, totalMarks) → `MockTestQuestion` (ordered link to `Question`) → `MockTestAttempt` (answers JSON, score, correct/incorrect/skipped, timeSpentSec, `userId:'demo-user'`).
- **API:** `GET /api/mock-tests`, `GET /api/mock-tests/[slug]` (with questions), `POST /api/mock-tests/submit`.
- **Scoring (`src/app/api/mock-tests/submit/route.ts`):** hardcoded `score = correct * 2` with a comment "2 marks per question (UGC NET pattern)"; no negative marking; no per-question marks; skipped questions are recorded as `Attempt` rows with `selectedAnswer:'X'`; topic-wise breakdown computed via a second query; a `StudySession` row is written per submission.
- **Client:** `mock-test-runner-view.tsx` — client-side countdown with localStorage persistence and `beforeunload` guard; `mock-test-result-view.tsx` — recharts topic-wise breakdown, per-question review.
- **Limitations (explicit):** server does not enforce time (submit is accepted any time); user identity is fixed to demo-user; single-response MCQs only; no resume across devices; no section structure; no configurable pattern; no Hindi. The engine README explicitly lists migrating this route to `scoreExam` as **not yet done** ("Current boundary").

## 3. PYQ system (research + practice, working)

- **Two data paths:**
  - Enriched path: `Question` rows with `sourceType official_pyq|verified_pyq` + full provenance (`pyqYear`, `pyqSession`, `pyqShift`, `pyqQuestionNumber`, `pyqPaperId`, `answerKeyRef`, `verificationStatus`, `answerConfidence`, `fingerprint` dedup).
  - Legacy path: standalone `PYQ` model (subjectId/topicId/year/question/options/answer) — still queried by `/api/pyqs` for the PYQ Library view.
- **Provenance registries:** `PYQSource` (title, url, domain, sourceType official|archive|coaching|community, authorityLevel tier1–tier4, questionCount, answerKeyAvailable) and `ExamPaper` (paperId e.g. `2024-06-cs-p2-s1`, year, cycle, shift, paper, subject, totals, negativeMarking, verificationStatus). Live: 14 sources, 14 papers.
- **Dashboards:** `pyq-dashboard-view.tsx` (stats, per-year), `coverage-matrix-view.tsx` (year × cycle heatmap) — the latter calls the missing `/api/pyqs/coverage` (404 live), so its data layer is broken.
- **Live content:** 107 exam-style (`verified_pyq`) questions across 2015–2024 (counts by year: 2015:10, 2016:5, 2017:11, 2019:8, 2020:8, 2021:8, 2022:11, 2023:27, 2024:18). All were relabelled from `official_pyq` to `verified_pyq` in an earlier integrity fix (worklog) — i.e., they are exam-style, not verbatim NTA papers.

## 4. CBT examination engine (new; code-complete; live broken)

### 4.1 Configuration core — `src/lib/exam/` (pure TypeScript, no DB/React)

| File | Responsibility (verified) |
|---|---|
| `types.ts` (366 l.) | `ExamProfile` config type: family (`UGC_NET|GATE`), authority (`NTA|IIT_MADRAS`), nested `ExamSection` tree (kind paper/general-aptitude/subject/engineering-mathematics/subject-core/custom, questionCount nullable for marks-only leaves, per-rule `QuestionRule{responseType, marks, count?, presentationTypes?}`), `MarkingScheme` (single: none or fraction-of-question-marks; multiple: exact-match only, no partial; numeric: no negative, precision 0–6 + tolerance absolute/relative/none; droppedQuestion: award-all/award-attempted/none), `LanguageConfig`, `NavigationConfig` (backward nav, section switching/locking, review marking, palette, order randomization, calculator), `ResultConfig`, `SelectionPolicy`, `SourceReference` |
| `schema.ts` | Zod structural validation of profile JSON |
| `validate.ts` (525 l.) | Semantic validation — totals, section-tree sums, marks, languages, sources |
| `blueprint.ts` | Section traversal (`getLeafSections`, `getSectionNodes`, `findSection`), deep freeze, version comparison |
| `fractions.ts` | Exact rational arithmetic so GATE 1/3 and 2/3 penalties never suffer float error |
| `paper.ts` (315 l.) | `validateExamPaper(profile, paper, {enforceQuestionCount, enforceMarks, enforceProfileVersion})` |
| `scoring.ts` (510 l.) | `scoreExam` / `scoreQuestion`: MCQ/MSQ/NAT evaluation, penalties, dropped-question policy, `clampTotalToZero` (totals only; sections stay signed), section + question breakdowns, exact rational mirrors (`result.exact`) |
| `registry.ts` | Immutable versioned registration; effective-date resolution; draft-replace only; `ExamProfileRegistrationError` |
| `ugc-units.ts` (252 l.) | Official syllabus unit codes P1-U01…P1-U10, P2-U01…P2-U10 with names/descriptions; `UGC_FULL_PAPER_UNIT_QUESTION_COUNT = {I: 5, II: 10}`; practice-duration helper |
| `profiles/` | 6 concrete profiles + factory helpers (`common.ts`, 406 l.) |

**Shipped profiles (`src/lib/exam/profiles/index.ts`):**

| Code | Pattern | Status |
|---|---|---|
| `UGC-NET-DEC-2026` | 150 Q / 300 marks / 180 min, Paper I 50×2 + Paper II 100×2, no negative, bilingual P1 | published v1.0.0 |
| `UGC-NET-DEC-2026-P1` | 50 Q / 100 marks / 180 min (standalone practice, metadata-flagged) | published |
| `UGC-NET-DEC-2026-P2-CS` | 100 Q / 200 marks / 180 min (subject 87, English-only) | published |
| `UGC-NET-P1-U01` … `P1-U10`, `P2-U01` … `P2-U10` | 20 unit-practice profiles (5 Q P1 units, 10 Q P2 units, proportional duration) | published |
| `GATE-CS-2027` | 65 Q / 100 marks / 180 min; GA 10 Q/15 M; subject 55 Q/85 M with EM 13 M + CS 72 M (marks-only leaves); MCQ −1/3 and −2/3, MSQ/NAT no negative | published v1.0.0 |
| `GATE-DA-2027` | 65 Q / 100 marks / 180 min; GA 10/15; DS&AI 55/85 | published (content empty) |

All profiles carry `sources` (bulletin URLs + `retrievedAt`), immutable `deepFreeze`, and version/supersedes metadata. `exam-config.test.ts` asserts the official invariants (e.g. UGC 150/300/180; GATE GA 10/15, EM 13, CS 72; language configs).

### 4.2 Delivery core — `src/lib/cbt/`

| File | Responsibility (verified) |
|---|---|
| `question-pool.ts` (307 l.) | Loads `Question` rows `status:'published'` incl. reviewed-Hindi translations, converts each to a strict `CbtQuestionCandidate` — **rejects** malformed rows (missing options/keys, invalid numeric). Pool stats per paper, per GATE section, and per official UGC unit (`unitSingleCounts`). Distinguishes GA candidates (Paper I + aptitude-like units) from CS/EM/DS via `gateSection` + unit-name heuristics |
| `availability.ts` (112 l.) | Content-derived availability: UGC full paper needs **5 single-response Qs per P1 unit and 10 per P2 unit** (all units); P1 standalone 5/unit; P2 standalone 10/unit; unit practice needs the unit's full count; GATE CS needs 10 GA + 10 EM + 45 CS; GATE DA needs 10 GA + 55 DS (note: "no Data Science & AI questions are available yet") |
| `selection.ts` (477 l.) | Pure deterministic selection: verified-first, difficulty-ranked, `roundRobinByTopic` for syllabus coverage; exact section assignment incl. marks-only leaves (GATE EM) |
| `paper-builder.ts` (375 l.) | Builds frozen `CbtPaperSnapshot` (with answer keys, bilingual payloads, per-question negative-marking labels) + engine `ExamPaper`; **validates the assembled paper against the profile before any attempt exists**; `CbtContentError` carries validation issues |
| `attempt.ts` (1,040 l.) | Lifecycle: `startAttempt` (resume-or-create, one active attempt per profile per user), `saveAttempt` (normalized response patches + position, idempotent merge), `heartbeat` (remaining seconds from `expiresAt`), `submitAttempt` (idempotent; finalizes expired attempts; server-side expiry finalize on every read), `getAttemptResult` (resultJson), `listActiveAttempts`. Sanitization: `sanitizePaper` strips `correctOptionId(s)`/`numericAnswer`/`explanation`/`hindi.explanation` before the paper is sent to the browser. Cross-user access raises 404 (`findFirst {id, userId}`) |
| `candidate.ts` | `getCbtIdentity()`: session → userId (or demo-user) → `UserProfile` name; deterministic roll number `NETP-YYYY-NNNNNN` |
| `catalogue.ts` | `/api/exams` payload: published profiles + availability + active attempts + candidate; separates `entries` (startable) from `upcoming` (content insufficient) |
| `status.ts`, `ui-config.ts`, `client.ts`, `http.ts`, `types.ts` (511 l.) | Palette state computation; heartbeat interval/autosave debounce/time-warning constants; hash-route persistence; typed error mapping; full CBT DTO surface |

### 4.3 CBT UI (`src/components/views/exam-*.tsx`, `src/components/cbt/`)

- **Instructions view:** profile identity card (name, code, version, family, duration, Qs, marks), section table (per section: questions, marks, types, parents), marking scheme summary (exact −1/3, −2/3 labels), language availability, general instructions from the profile, candidate name/roll, **mandatory acknowledgement checkbox** before Start, active-attempt banner with Resume.
- **Runner view (1,301 l.):** server-clock countdown with warnings (critical-time threshold, configurable warning marks), section tabs, question palette with per-state colouring (answered / not-answered / marked / answered+marked / visited), single-choice radio, MSQ multi-select, NAT numeric input with precision, mark-for-review, clear response, prev/next navigation, debounced autosave (`saveAttempt`), 30s heartbeat, submit confirmation dialog with unanswered/marked counts, resume banner. Renders all presentation types: passages, tables, code, LaTeX (KaTeX), images.
- **Result view (844 l.):** totals (score, percentage, accuracy, correct/incorrect/unanswered, penalty, exact fractions), paper-level and unit-level performance tables, per-question review with filters (all/correct/incorrect/skipped/marked), full explanation + Hindi toggle where reviewed translations exist, "Retake" and "Back to catalogue" actions. No recharts — pure tables/badges.
- **Entry point:** the **Mock Tests** nav item opens `mock-tests-view.tsx`, which renders the CBT catalogue ("Full-length computer-based examinations…") with **upcoming/insufficient-content cards** for profiles that cannot be assembled, unit-practice sections for Paper I/II, active-attempt resume, and only then the legacy "Sectional practice mocks" section below.

### 4.4 Question content actually available to the CBT engine

- Original bank (`content/ugc-net/`, 395 Qs) is **imported as `status:'review'`** — invisible to the pool until admin approval; live stats (804 questions, 697 practice) suggest parts of the bank and other seeds have been published, but per-unit deliverable counts cannot be read from outside; the CBT catalogue is the intended display of this and is down.
- Curated CBT seed (`scripts/seed-cbt-content.ts`): 45 questions covering only 9 of 20 units partially (P1-U03:5, P1-U05:3, P1-U07:1, P1-U09:2, P1-U10:2, P2-U01:2, P2-U03:3, P2-U06:4, P2-U10:4) + 10 GATE (5 CS, 5 EM, **0 GA, 0 DA**).
- Consequence under `availability.ts` thresholds: **no UGC full-paper, standalone-paper, or unit-practice profile can assemble from the curated seed alone** (each P1 unit needs 5, each P2 unit 10 — several units have 0); GATE CS needs 10 GA (has 0); GATE DA needs 55 DS (has 0). Availability cards were designed exactly for this state; the runner blocks start until content exists.
- Bilingual: 26 reviewed Hindi translations exist in the seed; delivery falls back to English per question when a reviewed translation is missing.

### 4.5 Verification & tests around the CBT engine

- `tests/unit/exam-config.test.ts` — all shipped profiles validate; official pattern invariants; registry versioning/effective dates.
- `tests/unit/exam-scoring.test.ts` (+ `exam-fixtures.ts`) — scoring semantics (MCQ penalties as exact fractions, MSQ exact-match, NAT tolerance/precision, dropped questions, clamping).
- `scripts/verify-exam-profiles.ts` (`exam:verify`) — profile matrix + scoring smoke tests.
- `scripts/verify-cbt-content.ts` (`exam:verify:cbt`) — availability + deterministic assembly + all-correct scoring for every published profile against the real DB pool.
- `scripts/verify-cbt-flow.ts` (`exam:verify:flow`) — DB-backed lifecycle: start → save MCQ/MSQ/NAT → mark → clear → move → heartbeat → resume → submit with merge → result → idempotent resubmission → server-side expiry; asserts **no answer-key leakage** and cross-user isolation; cleans up its rows.

## 5. Result calculation & examination analytics

- **CBT:** `scoreExam` produces `ExamScoreResult` — totals (`ScoreCounts`: questionCount, answered, correct, incorrect, partial, unanswered, dropped, marksAwarded, penalty, rawScore, finalScore, maxMarks, percentage, accuracy), per-`SectionScore` (incl. parent chains), per-`QuestionScore` (marksAwarded/penalty/netMarks + exact rationals + outcome), persisted as `resultJson` on `ExamAttempt` with `papers` (Paper I/II rollup) and `units` (official unit rollup) plus full review payloads. `ExamAttempt` columns mirror key totals for SQL-level queries.
- **Practice/legacy analytics:** `Attempt` rows feed `/api/analytics`, `/api/dashboard` (progress rings, accuracy, streaks, mock average, study activity chart — recharts), `revision-view` (mistakes/bookmarked/weak/due), `recommendations` (tested in `tests/unit/recommendations.test.ts`).
- **PYQ analytics:** `/api/pyqs/analytics`, `/api/pyqs/dashboard`, `/api/pyqs/stats`, `/api/pyqs/dedup` (fingerprint duplicate detection).
- **Not present:** CBT attempt history/aggregation is not surfaced anywhere — results are reachable only via direct hash URL (`#/exam/result/:id`) or immediately after submit; there is no "my attempts" list, no trend across attempts, and `ExamAttempt` data is not merged into Dashboard/Analytics views.

## 6. Question-bank authoring & governance (summary; details in 01 §8)

- Typed TS bank under `content/ugc-net/` with a strict AUTHORING.md (coverage, difficulty 25/50/25, cognitive-skill floors, distractor rules) and **six machine-verification kinds** (math, code, SQL, DFA, graph, boolean).
- `scripts/validate-ugc-bank.ts` enforces the standard offline; `scripts/import-ugc-bank.ts` imports to a **review queue** (`status:'review'`) that only becomes deliverable after admin approval (`/api/admin/questions/review` — the one admin route that at least touches the session).
- Dedup by `fingerprint` (SHA-256 of normalized text); stable `questionCode` identity; `provenance` + `verificationData` audit fields.

## 7. Exam-information features (context)

- `about-exam-view.tsx` (pattern/eligibility summary), `exam-info-view.tsx` + `/api/exam-info` + `ExamInfo` model (admin-editable pattern/eligibility/dates/application/result/jrf content blocks, seeded by `prisma/seed-exam-info.ts`).
- `ExamCycle` DB model (pattern configuration: paper1/2 questions & marks, duration, correct/negative marks, language, syllabusVersion) — seeded by `prisma/seed-cs-exam.ts` ("UGC NET CS 2024-Pattern") but **not consumed by the CBT engine** (which uses TS profiles); it is a parallel, dormant configuration path.

## 8. Capability snapshot vs the four target examinations

| Capability | UGC NET P1 | UGC NET P2 (CS) | GATE CS&IT | GATE DA&AI |
|---|---|---|---|---|
| Official pattern profile | ✅ `UGC-NET-DEC-2026*` + 10 unit profiles | ✅ (subject 87) | ✅ `GATE-CS-2027` | ✅ `GATE-DA-2027` |
| Scoring semantics | ✅ +2, no negative (tested) | ✅ | ✅ −1/3, −2/3, MSQ exact, NAT tolerance (tested) | ✅ same engine |
| Bilingual delivery | ✅ per-question reviewed-Hindi fallback | ⚠ engine yes; subject-87 profile is English-only (by design) | n/a (English) | n/a |
| Question content | ⚠ partial units only (bank exists in review state) | ⚠ partial | ❌ 0 GA / 5 EM / 5 CS seeded | ❌ 0 DS |
| Attempt lifecycle (server-timed, resumable, idempotent) | ✅ code + `exam:verify:flow` | ✅ | ✅ | ✅ |
| Live operation | ❌ `/api/exams` 500 | ❌ | ❌ | ❌ |

## 9. Stated engine boundary (from `src/lib/exam/README.md`)

The engine's own "Current boundary" section confirms what is **intentionally not built yet**:
- profiles are not persisted in the database (TS objects only; no admin editor);
- `/api/mock-tests/submit` still uses its old hardcoded +2 logic (not `scoreExam`);
- mock-test **generation** (assembling named mock tests from the pool) does not exist;
- persistence adapters and admin UIs "belong outside this folder" — i.e., are future work.
