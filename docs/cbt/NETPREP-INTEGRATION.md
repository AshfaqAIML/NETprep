# NETPREP-INTEGRATION — How the unified CBT system is wired into the live website

Live site: https://netprep-sandy.vercel.app/ · Repository:
https://github.com/AshfaqAIML/NETprep

This document is the integration map required by Prompt 24: every
objective of the deployment brief, where it landed, and how the pieces
connect without disturbing the existing platform.

---

## 1. Objectives → reality

| # | Objective | Where it lives |
| --- | --- | --- |
| 1 | CBT navigation and entry points in the existing website | Header nav (`Mock Tests`, `CBT Simulator`, `Exam Dashboard`), homepage examination tracks, and the canonical `/cbt` routes (§3) |
| 2 | Reuse existing candidate accounts through the approved authentication adapter | NextAuth credentials sessions; the CBT engine keys attempts to the signed-in user id (`getCbtIdentity`), no parallel account store |
| 3 | Candidate examination history connected to the existing dashboard | `exam-dashboard` view ← `GET /api/exams/dashboard`; every submitted attempt with its frozen result snapshot and release-gated scores |
| 4 | Question-bank management integrated into the administrative interface | `admin-cbt` view ← `/api/admin/cbt/*` (metrics, attempt register, review queue, defect reports, question administration, system panel) |
| 5 | Existing learning materials, notes, lessons and PYQs preserved | Untouched: notes, cheat sheets, book library/reader, articles, planner, PYQ dashboards, practice tests all serve as before; the legacy sectional mock flow remains on the mock-test page |
| 6 | Support independent CBT deployment | Portable package: `/api/cbt/v1`, `/embed/cbt`, `packages/cbt-sdk`, `examples/cbt-host` — see `STANDALONE-DEPLOYMENT.md` |
| 7 | Production environment prepared | `PRODUCTION-DEPLOYMENT.md` + `.env.example` + `vercel.json` cron + `/api/health` |

## 2. Entry points

The brief asks for entry points covering: the three examination CBTs,
mock examinations, topic-wise practice, previous-year examinations and
examination results.

- **Homepage** — three examination tracks (UGC NET · GATE CS&IT ·
  GATE DS&AI), each resolving its available official-pattern paper from
  the live catalogue and linking into its flow.
- **Header navigation** — `Mock Tests` (the full CBT catalogue:
  curated managed mocks, official-pattern full papers, official-unit
  practice), `CBT Simulator` (exam-centre-style full-length practice
  with welcome screen and compatibility check), `Exam Dashboard`
  (history, trends, resumable sessions).
- **Topic-wise practice** — unit practice entries on the catalogue page
  (`UGC-NET-DEC-2026-P1-U01…U10`, `…P2-U01…U10`), plus the pre-existing
  practice-test and PYQ views.
- **Previous-year examinations** — the PYQ surfaces (`pyqs`,
  `pyq-dashboard`) remain; PYQ questions live in the same governed bank
  system (`sourceType: official_pyq`).
- **Examination results** — the result view after submission, the
  dashboard history, and per-attempt deep links (§3).

The existing homepage was not replaced; unrelated sections were not
redesigned.

## 3. Routing

The application is a single-page experience with client-side view
routing (zustand store) — so the brief's route list is honoured as
**real server-rendered pages** that mount the same SPA at the right
view (`src/components/app/app-shell.tsx`), added in Prompt 24:

| Route | Opens | Notes |
| --- | --- | --- |
| `/cbt` | `exam-dashboard` view | The CBT hub: available, resumable, history, analytics |
| `/cbt/ugc-net` | catalogue, UGC NET track | `family = UGC_NET` |
| `/cbt/gate/cs` | catalogue, GATE CS track | `family = GATE & subjectCode = CS` |
| `/cbt/gate/da` | catalogue, GATE DA track | `family = GATE & subjectCode = DA` |
| `/cbt/exams/[examId]` | instructions view | `examId` = profile code, e.g. `GATE-CS-2027` |
| `/cbt/session/[sessionId]` | runner view | `sessionId` = ExamAttempt id; resumes the live session |
| `/cbt/results/[resultId]` | result view | `resultId` = ExamAttempt id; review + analytics |

Notes on the mechanics:

- The pages server-render the target view directly (no home-screen
  flash) and mirror examination routes into the URL hash
  (`#/exam/instructions|runner|result/<id>`), so refresh, autosave and
  back buttons behave exactly like an in-app click.
- Track pages reuse one filter implementation (`src/lib/cbt/tracks.ts`)
  with the homepage's grouping rules, and show a "track only" chip that
  clears back to the full catalogue.
- Attempt/result URLs are candidate-scoped: the server only serves a
  session/result to its owner, so the deep links are share-safe.
- `/sitemap.xml` advertises the four public entry routes
  (`/cbt`, `/cbt/ugc-net`, `/cbt/gate/cs`, `/cbt/gate/da`); per-candidate
  URLs are deliberately not listed.

## 4. The authentication adapter

- Candidates authenticate once through the website's credentials
  provider (NextAuth). The CBT layer resolves the session to a
  `CbtIdentity` (`userId` + display candidate id) — the same key
  `ExamAttempt.userId` uses, which is what makes attempts portable
  across devices and what the dashboard scopes to.
- Anonymous visitors get the read-only `demo-user` identity: catalogue
  browsing is public, examinations require sign-in.
- Staff roles (`admin`, `exam_admin`, `super_admin`, `reviewer`) gate
  the administrative APIs and views; `ADMIN_EMAILS` optionally
  allowlists staff at registration. The v1 integration namespace
  accepts the same session **or** signed assertions from foreign
  backends (Prompt 18) — both resolve to the identical internal identity.

## 5. History ↔ dashboard

The candidate dashboard (Prompt 15) is the aggregation point:

- **History** comes exclusively from per-attempt `resultJson` snapshots
  frozen at submission — never from live bank state — so historical
  scores are immutable even when content is corrected later.
- Managed examinations honour their release policy: a submitted attempt
  shows `resultPendingReason` until the administrator releases results
  (`resultAvailable: false`).
- Trends (score over attempts), subject/topic performance, question-type
  performance, time management and prioritized revision recommendations
  are computed over the same snapshot data — all read-only over
  `ExamAttempt` rows.

## 6. Question-bank administration in the admin interface

The `admin-cbt` surface (Prompt 21) integrates the bank governance
delivered in Prompts 9–13:

- control-centre metrics (attempts, completion, queue, quality counters),
- attempt register with integrity-chain status, incident detail,
  audited recalculation and result flags,
- review queue and defect reports (Prompt 16),
- question administration (verification states, disabling a defective
  question for future tests while historical papers stay frozen),
- scheduled managed examinations with registration windows, attempt
  limits and result release (Prompt 14 builder).

Content pipelines (validation, import, publication, expansion) run as
repository scripts and are documented in `QUESTION-BANK-GUIDE.md`.

## 7. What was *not* changed

Per the brief, integration must not cost the platform its existing
capabilities:

- Notes, cheat sheets, books and readers, articles, planner,
  bookmarks, search, PYQ dashboards, analytics: untouched.
- The legacy sectional practice tests (short topic mocks on the
  practice-test flow) remain on the mock-tests page — they are hidden
  only on GATE-track catalogue pages where they are irrelevant.
- Homepage structure and design: unchanged apart from existing CBT
  track cards from earlier prompts.

## 8. Verification

`scripts/verify-production-integration.ts` (Prompt 24 gate,
`npm run exam:verify:production`, 92 checks) exercises this document's
claims mechanically: the route table, complete journeys for all three
families, dashboard history consistency, SSR of every public route,
the authenticated HTTP journey, the v1 integration perimeter, health
and migration status — all against the real production build.
