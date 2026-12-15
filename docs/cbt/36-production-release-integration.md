# 36 — Production Release and Integration (Prompt 24)

**Prompt 24 — NETPrep CBT production release and integration.** Complete
the portable CBT system and wire it into the existing live NETPrep
application: entry points for all three examination CBTs, mocks,
practice and PYQs; canonical routes; production environment
preparation; the seven required guides; final acceptance; and a final
implementation report with commit references.

Live site: https://netprep-sandy.vercel.app/ ·
Repository: https://github.com/AshfaqAIML/NETprep

---

## 1. Objectives → delivered

| Objective | Delivery | Commit |
| --- | --- | --- |
| CBT navigation and entry points in the existing website | Header/homepage tracks (earlier prompts) + canonical `/cbt` routes with per-examination pages and SSR view bootstrapping | `22287aa` |
| Reuse existing candidate accounts via the approved auth adapter | Already delivered (NextAuth credentials → `CbtIdentity`); this prompt's HTTP acceptance proves the real credentials journey end to end | `e000ae2` (evidence) |
| Candidate examination history connected to the existing dashboard | Already delivered (Prompt 15); re-verified for all three families incl. score/maxMarks consistency and release gating | `e000ae2` (evidence) |
| Question-bank management in the administrative interface | Already delivered (Prompts 9–13, 21); API surface referenced in `API-REFERENCE.md` / `ADMIN-GUIDE.md` | `903460c` |
| Existing learning materials, notes, lessons, PYQs maintained | Untouched by this prompt: `page.tsx` was refactored only to extract the shared shell (same views, same header/footer); legacy sectional mocks remain (hidden only on GATE tracks) | `22287aa` |
| Support independent CBT deployment | Already delivered (Prompt 18); operator runbook completed | `903460c` |
| Prepare the production environment | Deployment/monitoring/backup/restore runbooks, health + migration gates, go-live checklist | `903460c`, `e000ae2` |

## 2. What this prompt built

### 2.1 Canonical `/cbt` routes (`22287aa`)

The application is a single-page experience with client-side view
routing, so the brief's route list is honoured as real server-rendered
pages that mount the same SPA at the prescribed view:

| Route | View |
| --- | --- |
| `/cbt` | `exam-dashboard` — the candidate CBT hub |
| `/cbt/ugc-net` | catalogue, UGC NET track only |
| `/cbt/gate/cs` | catalogue, GATE CS&IT track only |
| `/cbt/gate/da` | catalogue, GATE DS&AI track only |
| `/cbt/exams/[examId]` | instructions for a profile code |
| `/cbt/session/[sessionId]` | live runner for an attempt id |
| `/cbt/results/[resultId]` | result review for an attempt id |

Mechanics: the shell moved from `src/app/page.tsx` to
`src/components/app/app-shell.tsx` with a deep-link `initial` route that
seeds the store before first paint (no home-screen flash), mirrors
examination routes into the existing URL-hash + resume storage
(`#/exam/instructions|runner|result/<id>`), and records the origin for
in-exam back buttons. A shared track taxonomy
(`src/lib/cbt/tracks.ts`) reuses the homepage's `family`+`subjectCode`
grouping so every surface partitions the catalogue identically; the
mock-test catalogue gained the track filter (clearable chip, track-aware
empty state, legacy sectional section hidden on GATE tracks). The
public routes are advertised in `/sitemap.xml`; candidate-scoped
attempt/result URLs are deliberately unlisted. The homepage itself was
not replaced and no unrelated section was redesigned.

### 2.2 Acceptance gate (`e000ae2`)

`scripts/verify-production-integration.ts`, wired as
`npm run exam:verify:production` — **92 checks**, all passing against
the real production build:

- **A. Route table** — all seven `/cbt` pages exist.
- **B. Three-family journeys** — UGC NET (`UGC-NET-DEC-2026-P1`),
  GATE CS (`GATE-CS-2027`), GATE DA (`GATE-DA-2027`): fresh start,
  frozen snapshot parity with the delivered paper, correct MCQ +
  wrong MCQ + correct MSQ/NAT answers (where the pattern has them),
  submit with client-state merge, correct/incorrect/unanswered/answered
  totals, final-score and penalty consistency within the profile's
  rounding contract, frozen maximum marks, post-submission
  retrievability.
- **C. History** — dashboard lists every submitted attempt, scores
  match within the dashboard's one-decimal display rule, maxima frozen,
  answered counts preserved, results released (self-run papers), both
  families spanned.
- **D. Public entry points over HTTP** (spawned standalone production
  server) — `/`, `/cbt`, `/cbt/ugc-net`, `/cbt/gate/cs`, `/cbt/gate/da`,
  `/embed/cbt` respond 200 with the expected server-rendered view
  markers.
- **E. Authenticated journey over HTTP** — real NextAuth credentials
  login on the production build, catalogue → start → save → submit →
  result → dashboard history.
- **F. Portable API perimeter** — public discovery (demo identity),
  invalid assertions rejected (never silent degradation), session
  identity accepted, demo assertion mint disabled.
- **G. Health and migrations** — `/api/health` database probe green;
  `prisma migrate status` up to date.

Two assertions initially failed and were **corrected against the
documented system semantics**, not by loosening: per-question net marks
are rounded to the profile's configured decimals (bound computed from
the number of scored questions), and the dashboard intentionally
displays scores to one decimal (Prompt 15 rule).

### 2.3 The seven required guides (`903460c`)

`PRODUCTION-DEPLOYMENT.md`, `STANDALONE-DEPLOYMENT.md`,
`NETPREP-INTEGRATION.md`, `API-REFERENCE.md`, `ADMIN-GUIDE.md`,
`CANDIDATE-GUIDE.md`, `QUESTION-BANK-GUIDE.md` — facts verified against
the code and database (982 published questions: 929 original practice +
53 official PYQ; 9 migrations; 15 v1 endpoints; 14 admin/cbt endpoints;
vercel.json cron). Planning targets in the specification (6,000-question
banks) are explicitly marked as targets, not claims.

## 3. Production build and deployment evidence

- `npm run build` (prisma generate → next build → standalone copy):
  succeeds; route manifest includes all `/cbt` pages
  (static: `/cbt`, `/cbt/ugc-net`, `/cbt/gate/cs`, `/cbt/gate/da`;
  dynamic: `/cbt/exams/[examId]`, `/cbt/session/[sessionId]`,
  `/cbt/results/[resultId]`).
- Migration state: `prisma migrate status` → up to date (9 migrations,
  `0_init` → `20261215130048_cbt_result_flags`).
- Automated tests: the full acceptance gate above (92 checks) plus the
  Prompt 23 suite (`npm run qa:acceptance`) remain green; the new gate
  reuses the load-test server machinery, so the same code path a
  production deployment would run is what was exercised.

**Honest production-readiness statement.** Everything verifiable from
this environment is verified: production build, engine behaviour over
that build, migration gates, health, integration perimeter and the
complete three-family journeys — against the release-candidate code and
the staging harness database (PostgreSQL 5433). What remains
operator-side before announcing production, per
`PRODUCTION-DEPLOYMENT.md` §11: set the production environment variables
(`DATABASE_URL`, `AUTH_SECRET`, `CBT_INTEGRITY_SECRET`, …) on the
hosting project, run `prisma migrate deploy` against the production
database, confirm the Vercel cron registration, and complete one manual
browser journey on the production URL. The spec's rule — do not claim
production readiness until the actual deployment and critical
examination workflows have been verified — is honoured here.

## 4. Commit references (this prompt)

| Commit | Content |
| --- | --- |
| `22287aa` | `feat(cbt): canonical /cbt entry routes wired into the live site (Prompt 24)` — 8 route pages, AppShell extraction, track taxonomy + catalogue filter, sitemap |
| `e000ae2` | `test(cbt): production release + integration acceptance gate (Prompt 24)` — `scripts/verify-production-integration.ts`, `npm run exam:verify:production` |
| `903460c` | `docs(cbt): the seven production guides required by Prompt 24` |
| (this commit) | `docs(cbt): Prompt 24 report and worklog` |

## 5. Files changed in this prompt

```
src/app/cbt/page.tsx                              new  /cbt hub
src/app/cbt/ugc-net/page.tsx                      new  UGC NET track
src/app/cbt/gate/cs/page.tsx                      new  GATE CS track
src/app/cbt/gate/da/page.tsx                      new  GATE DA track
src/app/cbt/exams/[examId]/page.tsx               new  instructions deep link
src/app/cbt/session/[sessionId]/page.tsx          new  live session deep link
src/app/cbt/results/[resultId]/page.tsx           new  result deep link
src/components/app/app-shell.tsx                  new  shared SPA shell + deep links
src/lib/cbt/tracks.ts                             new  shared track taxonomy
src/app/page.tsx                                  mod  thin wrapper around AppShell
src/app/sitemap.ts                                 mod  public /cbt routes listed
src/components/views/mock-tests-view.tsx          mod  track filter + gating
scripts/verify-production-integration.ts          new  92-check acceptance gate
package.json                                       mod  exam:verify:production
docs/cbt/PRODUCTION-DEPLOYMENT.md                 new
docs/cbt/STANDALONE-DEPLOYMENT.md                 new
docs/cbt/NETPREP-INTEGRATION.md                   new
docs/cbt/API-REFERENCE.md                         new
docs/cbt/ADMIN-GUIDE.md                           new
docs/cbt/CANDIDATE-GUIDE.md                       new
docs/cbt/QUESTION-BANK-GUIDE.md                  new
docs/cbt/36-production-release-integration.md     new  this report
worklog.md                                        mod  Task ID 37 entry
```

## 6. Not claimed

- No new examination content was authored this prompt; bank counts are
  stated exactly (982 published) and expansion targets remain targets.
- The production hosting project's environment variables and live
  database are operated by the site owner; this prompt prepares and
  documents them (`PRODUCTION-DEPLOYMENT.md`) and verifies everything
  locally verifiable, per §3.
- Marking-rule depth, security, performance and accessibility are owned
  by the focused Prompt 5–23 suites, which remain green; this gate
  proves the assembled whole.
