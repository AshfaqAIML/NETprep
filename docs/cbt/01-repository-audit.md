# 01 — Repository Audit: NETPrep Unified CBT Preflight

**Audit date:** 2026-12-12
**Repository:** https://github.com/AshfaqAIML/NETprep.git (branch `main`, HEAD `5a17853`, last commit 2026-11-16)
**Live deployment:** https://netprep-sandy.vercel.app/
**Audit method:** Full clone and direct source inspection of every subsystem named in the investigation brief, plus live probing of the deployed HTTP endpoints. README/worklog claims were treated as claims, not facts; every finding below cites a file path that was actually read.

---

## 1. Technology stack (verified in `package.json`)

| Layer | Technology | Version (declared) | Notes |
|---|---|---|---|
| Framework | `next` | ^16.1.1 | App Router, `output: "standalone"` |
| UI runtime | `react` / `react-dom` | ^19.0.0 | |
| Language | `typescript` | ^5 | `next.config.ts` sets `typescript.ignoreBuildErrors: true` |
| Styling | `tailwindcss` ^4, `tailwindcss-animate`, `tw-animate-css` | Tailwind 4 line | `tailwind.config.ts`, `postcss.config.mjs`, `globals.css` |
| Component library | shadcn/ui pattern (48 files in `src/components/ui/`) over Radix primitives | ^1.x–^2.x per package | Source-owned components, no runtime lib |
| ORM | `prisma` + `@prisma/client` | ^6.11.1 | Schema provider `postgresql` |
| Auth | `next-auth` v4 (^4.24.11), `@auth/prisma-adapter` ^2.11.3, `bcryptjs` ^3.0.3 | JWT strategy | |
| State | `zustand` ^5.0.6 | Client-only | |
| Charts | `recharts` ^2.15.4 | Used in 3 views + `ui/chart.tsx` | |
| Math/LaTeX | `katex` ^0.19.0, `remark-math` ^6, `rehype-katex` ^7 | Centralized in `src/components/shared/markdown.tsx` | |
| Markdown | `react-markdown` ^10.1.0, `remark-gfm` ^4 | | |
| Validation | `zod` ^4.0.2 | Used by the exam profile schema | |
| Other | `framer-motion`, `lucide-react`, `sonner`, `next-themes`, `next-intl`, `date-fns`, `uuid`, `sharp`, `@aws-sdk/client-s3`, `@mdxeditor/editor`, `z-ai-web-dev-sdk` ^0.0.18 | | `z-ai-web-dev-sdk` is installed but unused by exam code |
| Package manager | Bun (`bun.lock` committed; scripts run via `bun`) | | |

**Build/test scripts (`package.json`):**
- `build` = `prisma generate && next build && cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/`
- `start` = `NODE_ENV=production bun .next/standalone/server.js`
- `test` = `bun test tests/unit/`
- `exam:test`, `exam:verify`, `exam:verify:cbt`, `exam:verify:flow` — examination-specific gates
- `db:push` = `prisma db push --accept-data-loss` (⚠ destructive flag; see §5.4)
- Six seed scripts + books importer (see §8)

## 2. Application architecture

### 2.1 Single-page application shell

The entire user-facing product is **one Next.js route**. `src/app/` contains only:

```
src/app/
├── api/            # 67 API route files (see §6)
├── globals.css
├── layout.tsx      # Root layout: ThemeProvider, AuthProvider, Toaster, APK prompt provider
├── manifest.ts     # PWA manifest
├── page.tsx         # The SPA shell
└── sitemap.ts       # Static sitemap generator
```

`src/app/page.tsx` ('use client') renders `Header` / `Footer` / `SearchModal` and a `ViewRouter` switch over ~38 view keys stored in Zustand (`src/lib/store.ts`, `useAppStore`). Navigation is purely client-side (`navigate(view, params)`); there are **no content routes, no nested layouts, no server actions, and no middleware** (`middleware.ts` does not exist anywhere in the repo).

### 2.2 CBT deep-link routing

The only URL-addressable state is the CBT area. `src/lib/cbt/client.ts` implements a small hash router (`#/exam/instructions/:code`, `#/exam/runner/:attemptId`, `#/exam/result/:attemptId`) with `localStorage` fallback so an in-progress attempt survives a lost hash. `page.tsx` restores the route on mount, listens for `hashchange`, and clears the pointer when the user leaves the exam views (`EXAM_VIEWS` set). Exam views suppress the normal Header/Footer chrome and render on a light slate background.

### 2.3 View inventory (`src/components/views/`)

38 view files. Exam-relevant ones:

| File | Lines | Role |
|---|---|---|
| `mock-tests-view.tsx` | 763 | Entry point: CBT catalogue (full papers + 20 unit-practice cards) **and** legacy sectional mocks below |
| `exam-instructions-view.tsx` | 649 | Profile summary, section/marking table, general instructions, candidate identity, acknowledgement checkbox, active-attempt resume |
| `exam-runner-view.tsx` | 1301 | Server-timed runner: sections, palette, autosave, heartbeat, MSQ/NAT inputs, mark-for-review, submit confirmation |
| `exam-result-view.tsx` | 844 | Score summary, section/unit performance tables, per-question review with filters (no recharts; CSS/tables only) |
| `mock-test-runner-view.tsx` / `mock-test-result-view.tsx` | — | Legacy mock runner (client timer, localStorage) and result (recharts) |
| `practice-view.tsx`, `revision-view.tsx`, `pyq-dashboard-view.tsx`, `coverage-matrix-view.tsx`, `admin-view.tsx`, `admin-review-queue.tsx`, `dashboard-view.tsx`, `analytics-view.tsx` | — | Practice engine, revision centre, PYQ research dashboards, admin CMS, student dashboards |

### 2.4 Shared components

- `src/components/cbt/`: `palette.tsx` (question palette), `question-content.tsx` (KaTeX/code/table/passage/image rendering + answer inputs for single/multiple/numeric), `language-toggle.tsx` (EN/HI toggle for bilingual papers).
- `src/components/layout/`: `header.tsx` (sticky nav; desktop shows Home / About Exam / Subjects / Dashboard + ⌘K search), `footer.tsx`, `search-modal.tsx`.
- `src/components/shared/`: `markdown.tsx` (remark-math + KaTeX), `progress-ring.tsx`, `source-badge.tsx`, `states.tsx` (loading/empty/error), `bookmark-button.tsx`.
- `src/components/ui/`: 42 shadcn/ui components (accordion → tooltip), including `chart.tsx` (recharts wrapper).
- `src/components/apk/`: PWA/Android APK install prompt plumbing.

## 3. Directory map (top level)

```
netprep/
├── src/                    # Application code (see §2, §6, §7)
├── prisma/                 # schema.prisma + 7 seed scripts (NO migrations/ directory)
├── content/ugc-net/        # Typed original question bank: 395 questions, authoring standard (§8)
├── scripts/                # Import/validate/verify harnesses (§8, §9)
├── tests/                  # bun unit tests + 3 runtime shell scripts (§9)
├── docs/ (new)             # This audit series
├── public/                 # Static assets, PWA icons, downloads/
├── BUUK/                   # 3 source PDFs (Paper I English, Paper II syllabus, Paper II part 1)
├── ugc-net-books-module/   # Docs-only module (CONFIGURATION/INSTALLATION/INTEGRATION/… + tests/)
├── examples/websocket/     # Scaffold example (excluded from tsconfig)
├── mini-services/          # Empty
├── .zscripts/              # Build/dev helper scripts from the original dev platform
├── download/, upload/, tool-results/  # Scratch dirs (committed; hygiene issue)
├── Dockerfile, docker-compose.yml, Caddyfile, .dockerignore
├── next.config.ts, tailwind.config.ts, tsconfig.json, eslint.config.mjs, components.json
├── .env.example            # Complete, well-documented (§10)
├── README.md, worklog.md (64 KB dev log), LICENSE (MIT + NTA/UGC disclaimer)
```

## 4. Data layer — `prisma/schema.prisma` (846 lines, 39 models)

> Note: the project worklog still describes "27 models" — that count predates the book-reading module (BookChapter, ReadingProgress, Highlight, BookNote, BookBookmark, ReadingHistory, ReaderPreference), `QuestionTranslation` and `ExamAttempt`. The current schema defines **39** models.

### 4.1 Model inventory

| Group | Models |
|---|---|
| Content hierarchy | `Subject` (slug, code, paper I/II), `Unit` (@@unique[subjectId,slug]), `Topic` (@@unique[unitId,slug]) |
| Study resources | `Note`, `CheatSheet`, `Book` (+ `fileData Bytes` stored in DB), `BookChapter`, `ReadingProgress`, `Highlight`, `BookNote`, `BookBookmark`, `ReadingHistory`, `ReaderPreference` |
| Question bank | **`Question`** (see §4.2), `QuestionTranslation` (reviewed `hi` only) |
| Legacy exam | `PYQ` (standalone legacy PYQ model), `MockTest`, `MockTestQuestion`, `MockTestAttempt`, `ExamCycle` (DB pattern config — unused by the CBT engine) |
| CBT | **`ExamAttempt`** (see §4.3) |
| Auth | `User` (role: student|admin), `Account`, `Session`, `VerificationToken`, `UserProfile` |
| Progress/usage | `Attempt` (per-question), `TopicProgress`, `StudySession`, `StudyTask`, `Bookmark`, `UserNote`, `Report` |
| Exam info / provenance | `ExamInfo`, `PYQSource` (authority tiers), `ExamPaper` (year×cycle×shift paper registry for PYQ provenance) |

### 4.2 `Question` — the central bank model (lines 324–419)

Beyond the editorial fields (questionText, optionA–D, correctAnswer, explanation, difficulty, questionType, topicId), it carries:

- **Paper & syllabus mapping:** `paper` ("I"|"II"), `syllabusUnit` (official codes `P1-U01`…`P2-U10`, kept separate from the editorial Topic hierarchy), `gateSection` (general-aptitude | engineering-mathematics | computer-science | data-science-ai).
- **CBT delivery:** `responseType` (single|multiple|numeric — authoritative for scoring), `correctOptions` (JSON array for MSQ), `numericAnswer`/`numericTolerance`/`numericToleranceMode`/`numericPrecision` (NAT), `presentationType` (text|passage|table|diagram|code|mathematical|data-interpretation), `passage`, `codeSnippet`, `tableMarkdown`, `imageUrl`.
- **Identity & editorial:** `questionCode` @unique (stable human ID, e.g. `UGC-P1-U01-101`), `fingerprint` @unique (SHA-256 dedup hash), `examName`, `subject`, `subtopic`, `cognitiveSkill`, `marks`, `batch`, `provenance`, `verificationData`, `reviewedBy`, `reviewNotes`, `status` (draft|review|published|archived).
- **Source trust:** `sourceType` (official_pyq | verified_pyq | practice | mock), `isPYQ`, `pyqYear`/`pyqSession`/`pyqShift`/`pyqQuestionNumber`/`pyqExamDate`/`pyqPaperId`, `source`, `sourceUrl`, `sourceReference`, `answerKeyRef`, `verified`, `verifiedAt`, `verificationStatus`, `answerConfidence`, `answerSource`, `isCurrentSyllabus`, `syllabusVersion`.
- **Relations:** `mockTests MockTestQuestion[]`, `attempts Attempt[]`, `translations QuestionTranslation[]`.
- **Indexes (10):** `[sourceType]`, `[paper]`, `[paper,responseType]`, `[paper,syllabusUnit]`, `[status,paper]`, `[batch]`, `[gateSection]`, `[pyqYear,pyqSession]`, `[pyqPaperId]`, `[topicId]`.

### 4.3 `ExamAttempt` — the CBT attempt model (lines 552–592)

Frozen-snapshot design: `paperJson` (delivered paper **including answer keys**, never sent to the browser pre-submit), `responsesJson`, `resultJson`; server-authoritative timing (`startedAt`, `expiresAt`, `durationSec`, `lastHeartbeatAt`, `lastSavedAt`); lifecycle fields (`status` in_progress|submitted|abandoned, `acknowledgedAt`, `submittedAt`, `submittedReason` manual|timer_expired); profile denormalization (`profileCode`, `profileVersion`, `profileName`, `profileFamily`, `subjectName`); candidate identity (`candidateName`, `candidateId`); live counters (answered/marked/visited counts, score, maxMarks, correct/incorrect/unanswered, penalty); position (`currentSectionId`, `currentQuestionId`). Indexes: `[userId,profileCode,status]`, `[status,expiresAt]`, `[userId,createdAt]`.

### 4.4 Migration state — important

- There is **no `prisma/migrations/` directory**. The database schema is managed exclusively with `prisma db push` (and `db:push` passes `--accept-data-loss`).
- `datasource db.provider = "postgresql"`, while `.env.example` defaults `DATABASE_URL` to a SQLite file — the README documents flipping the provider for local dev. Postgres-only column types (`@db.Text` on `paperJson`, etc.) mean the SQLite path is stale for the CBT tables.
- Consequence: production schema drift is invisible (no migration history). This is the leading suspect for the live CBT 500 (§12.3).

## 5. Authentication, identity, authorization

### 5.1 What exists (`src/lib/auth/index.ts`, `src/app/api/auth/`)

- NextAuth v4 options: JWT session strategy; CredentialsProvider (email+password, bcrypt compare against `User.passwordHash`); Google/GitHub OAuth providers enabled only when their env vars are set.
- `jwt`/`session` callbacks propagate `id` and `role` onto the session user.
- `registerUser()` + `/api/auth/register` (POST works on live, returns 201).
- `getCurrentUserId(session)`: **returns `'demo-user'` when there is no session** — the documented single-user fallback.
- `src/lib/cbt/candidate.ts`: `getCbtIdentity()` resolves session → userId → `UserProfile.name`; derives a deterministic display roll number `NETP-<year>-<6-digit hash>` (`candidateIdFor`). The ID is display-only, not a credential.
- `src/components/views/auth-view.tsx` + `auth-provider.tsx` provide the sign-in UI and SessionProvider.

### 5.2 Authorization — effectively absent

- `User.role` exists (`student | admin`) but **no route or view checks it**.
- All `/api/admin/*` endpoints except `questions/review` perform **no session or role check at all**. Verified live: `GET /api/admin/stats` returns full platform statistics (804 questions, 4 users, etc.) with no cookie — HTTP 200.
- `src/app/api/admin/questions/route.ts` (GET list, POST create, and the `[id]` route for PUT/DELETE) has no auth guard. `admin/questions/review` uses the session **only to attribute the reviewer**, not to authorize the request.
- There is no `middleware.ts` to protect route groups.

### 5.3 User-data linkage

Nearly every user-scoped model (`Bookmark`, `Attempt`, `MockTestAttempt`, `ExamAttempt`, `TopicProgress`, `StudySession`, `StudyTask`, `UserNote`, `ReadingProgress`, `Highlight`, `BookNote`, `BookBookmark`, `ReadingHistory`, `ReaderPreference`, `UserProfile`) uses a **plain `userId String @default("demo-user")` with no foreign key** to `User`. Multi-user behaviour is by convention (queries filter on the string), not by referential integrity.

## 6. API surface (`src/app/api/`)

### 6.1 Examination (new CBT, all thin wrappers over `src/lib/cbt`)

| Route | Handler |
|---|---|
| `GET /api/exams` | `getCbtCatalogue` — published profiles, content availability, active attempts |
| `GET /api/exams/[code]` | `getCbtProfileDetail` |
| `POST /api/exams/attempts` | `startAttempt` (resumes existing; 201 new / 200 resumed) |
| `GET /api/exams/attempts/[id]` | `getAttemptPayload` (sanitized paper — no answer keys) |
| `PUT/PATCH /api/exams/attempts/[id]` (save) | `saveAttempt` — response patches + position merge |
| `POST /api/exams/attempts/[id]/heartbeat` | `heartbeat` — remaining time from server clock |
| `POST /api/exams/attempts/[id]/submit` | `submitAttempt` — idempotent, merges client responses |
| `GET /api/exams/attempts/[id]/result` | `getAttemptResult` |

Errors flow through `src/lib/cbt/http.ts` (`CbtAttemptError{statusCode, code}` → JSON).

### 6.2 Legacy exam/practice

- `GET /api/questions` (filters: subject/unit/topicId/difficulty/pyq/sourceType/year/mode/limit), `POST /api/questions/attempt` (records `Attempt`, returns correctness + explanation), `GET /api/questions/[id]/history`.
- `GET /api/mock-tests`, `GET /api/mock-tests/[slug]`, `POST /api/mock-tests/submit` — legacy engine with **hardcoded `+2` scoring, `userId:'demo-user'`, no server timer** (the engine README explicitly lists migrating this route as out of scope).

### 6.3 PYQ research system

`/api/pyqs` (+ `/analytics`, `/dashboard`, `/dedup`, `/sources`, `/stats`). Note: the API client (`src/lib/api.ts`, `pyqCoverage()`) calls **`/api/pyqs/coverage`, which does not exist** — 404 live; `coverage-matrix-view.tsx` consumes it, so that view cannot load its intended dataset (it likely falls back to an error state).

### 6.4 Admin

`/api/admin/questions` (GET/POST), `/api/admin/questions/[id]` (PUT/DELETE), `/api/admin/questions/review` (review queue: approve/reject, attribution), `/api/admin/reports`, `/api/admin/stats`.

### 6.5 Content & platform

`/api/subjects`, `/api/subjects/[slug]`, `/api/notes`(+`[slug]`), `/api/cheat-sheets`, `/api/books` (11 sub-routes incl. library/progress/highlights/notes/bookmarks/history/preferences/`[id]/file` PDF streaming), `/api/articles`(+`[slug]`), `/api/faqs`, `/api/resources`, `/api/exam-info`, `/api/search`, `/api/dashboard`, `/api/analytics`, `/api/progress`(+`/topic`), `/api/profile`, `/api/planner`(+`/task/[id]`), `/api/revision`, `/api/user-notes`(+`[id]`), `/api/bookmarks`(+`[id]`), `/api/reports`, `/api/downloads/track`, `/api/releases/latest`, `/api/health`, `/api/auth/*`.

Client wrapper: `src/lib/api.ts` (306 lines, typed fetch helpers for all of the above).

## 7. Service adapters & external integrations

`src/lib/services/`: `storage/index.ts` (local FS vs S3-compatible incl. R2/MinIO), `email/index.ts` (noop/SMTP/Resend), `ai/index.ts` (noop/OpenAI/Anthropic/Google), `search/index.ts` (postgres/Meilisearch/Typesense). All env-switched and fail-graceful. Live health check reports: storage=local, email=none, ai=none, search=postgres — i.e. **no external services are actually wired in production**.

## 8. Question-bank infrastructure & authoring standard

### 8.1 The original bank (`content/ugc-net/`)

- 36 typed TypeScript batch files (`paper-1/u01-b1.ts` … `paper-2/u07-b3.ts`) exporting `questions: UgcQuestion[]` — **395 original practice questions** (verified by counting `code: 'UGC-P…'` entries), each with a stable code (`UGC-P1-U01-101` style), cognitive skill, presentation type, and provenance.
- `AUTHORING.md` defines a rigorous standard: exactly one defensible key; distractor quality rules; ≥4 topics & ≥6 subtopics per unit; difficulty target 25/50/25; ≥3 question types and ≥4 cognitive skills per unit; **independent machine verification** for math (`expression/expected/tolerance`), code (JS/Python stdout), SQL (in-memory SQLite row comparison), DFA (transition table + acceptance tests), graph (MST/shortest-path/connected/acyclic/bipartite), and Boolean circuits (truth tables). Prohibited: claiming official-PYQ status, copied material, ambiguous keys.
- `manifest.ts` (units + batches), `types.ts`, `_template.ts`.

### 8.2 Import, review, and verification pipeline

- `scripts/import-ugc-bank.ts` — imports batches as `status:"review"` (invisible to the CBT pool until approved via `/api/admin/questions/review`); validates code format, marks=2, single-response, option integrity; upserts by `questionCode`; `--reset-review` opt-in.
- `scripts/validate-ugc-bank.ts` (779 lines) — runs the AUTHORING verification kinds independently; blocks batches on failure.
- `scripts/seed-cbt-content.ts` (1,707 lines) — idempotent curated CBT seed: **45 questions** (26 with reviewed Hindi), fingerprint-keyed, mapped to official syllabus units. Coverage: P1-U03(5), P1-U05(3), P1-U07(1), P1-U09(2), P1-U10(2), P2-U01(2), P2-U03(3), P2-U06(4), P2-U10(4) + 10 GATE-tagged (5 computer-science, 5 engineering-mathematics). **This is far below full-paper thresholds** (see 02/03).
- `scripts/backfill-ugc-legacy.ts` — maps legacy editorial unit names → official unit codes.

### 8.3 Other seeds

`prisma/seed.ts` (full demo content: 5 subjects, 24 units, 81 topics, notes, 25 MCQs, 2 mock tests, demo profile), `seed-pyqs.ts` + `seed-pyqs-expanded.ts` (PYQs 2015–2024; live DB shows 107 verified_pyq), `seed-pyq-sources.ts` (14 sources live), `seed-cs-exam.ts` (seeds `ExamCycle` + CS PYQs), `seed-exam-info.ts`, `scripts/books-importer.ts`.

## 9. Tests, verification, build pipeline

- **Unit tests** (`tests/unit/`, `bun test`): `exam-config.test.ts` (437 lines — profile/paper/registry validation incl. official invariants for UGC 150/300/180 and GATE 65/100), `exam-scoring.test.ts`, `exam-fixtures.ts`, plus pre-CBT suites `scoring.test.ts` (legacy mock scoring), `progress.test.ts`, `recommendations.test.ts`, `validation.test.ts`. Worklog (pre-CBT phase) recorded 45 passing tests.
- **Verification scripts:** `scripts/verify-exam-profiles.ts` (`exam:verify`), `scripts/verify-cbt-content.ts` (`exam:verify:cbt` — availability + assembly + all-correct scoring per published profile), `scripts/verify-cbt-flow.ts` (`exam:verify:flow` — 538-line DB-backed lifecycle test: start→save→resume→submit→result→idempotent resubmission→server expiry; asserts no answer-key leakage and cross-user isolation; cleans up its attempts).
- **Build pipeline:** local scripts only. **No CI/CD** (worklog confirms; no `.github/` directory).
- `tests/*.sh` — three platform runtime scripts (database/python runtime builds), not part of `bun test`.
- Quality gates used by the project: `bun run lint`, `tsc --noEmit` (src-only; scaffold dirs excluded), `bun run exam:*`.

## 10. Environment variables (from `.env.example`)

Required: `DATABASE_URL`, `AUTH_SECRET`. Optional groups: auth (`AUTH_PROVIDER`, Google/GitHub OAuth), storage (`STORAGE_PROVIDER` local|s3 + S3_*), email (`EMAIL_PROVIDER` none|smtp|resend), search (`SEARCH_PROVIDER` postgres|meilisearch|typesense), AI (`AI_PROVIDER` none|openai|anthropic|google), analytics (`ANALYTICS_PROVIDER` none|posthog`), rate limiting (`RATE_LIMIT_PER_MINUTE` — **defined but not referenced anywhere in `src/`; not implemented**), APK distribution (`APK_*`), `NEXT_PUBLIC_APP_URL`.
Live evidence: `NEXT_PUBLIC_APP_URL` is unset (sitemap.xml emits `http://localhost:3000`), and `AUTH_SECRET` is missing/misconfigured (see §12.3).

## 11. Deployment

- **Live:** Vercel (health endpoint reports `environment: production`, service `netprep-hub`, version `1.0.0`, DB latency ~643 ms, search provider postgres). Deployed from `main`.
- **Docker:** multi-stage `Dockerfile` (node:20-alpine, bun install, standalone output, non-root user, healthcheck on `/api/health`), `docker-compose.yml` (app + postgres:16-alpine with volumes/healthchecks), `Caddyfile` for reverse proxy.
- **Standalone/integrated:** `output: "standalone"` supports VPS/self-host; README documents Vercel/Render/Cloudflare/VPS paths. The app has no build-time coupling to any host; provider adapters isolate storage/email/search/AI.
- **PWA:** `manifest.ts` + APK install-prompt plumbing (silent until an APK is reachable).

## 12. Live-site inspection (2026-12-12)

### 12.1 Working

- `/` HTTP 200 — hero "Prepare smarter for UGC NET", CTAs, quick-access cards (Paper I, Paper II, 107 PYQs, Books, Notes, Cheat Sheets, Practice, Mock Tests, Revision), popular subjects (CS 72 PYQs, Paper I 35 PYQs), study resources, preparation snapshot.
- Navigation: desktop (Home, About Exam, Subjects, Dashboard, ⌘K search, Get App, sign-in), mobile sheet with full item list; footer (Platform / Preparation / Official groups).
- `/api/health` 200 (DB, storage, email, ai, search checks).
- `/api/mock-tests` 200 (2 legacy mocks), `/api/pyqs` 200, `/api/analytics` 200, `/api/progress` 200, `/api/pyqs/dedup` 200, `/api/questions` 200, `/api/auth/register` 201, `/api/admin/stats` 200 (unauthenticated).
- Live DB (via admin/stats): **804 questions** (400 Paper I / 404 Paper II; 697 practice + 107 verified_pyq), 14 exam papers, 14 sources, 28 units, 255 topics, 5 subjects, 14 notes, 3 articles, 4 users, 25 question attempts, 0 mock attempts.

### 12.2 Broken or misconfigured on live

| Endpoint / artefact | Status | Observation |
|---|---|---|
| `GET /api/exams` | **500** — `{"error":"The examination service could not complete the request"}` | The entire CBT catalogue is down in production |
| `GET /api/exams/GATE-CS-2027` | **500** (same error) | |
| `GET /api/auth/providers` | **500** — "There is a problem with the server configuration" | NextAuth cannot initialize (almost certainly missing `AUTH_SECRET` on Vercel) |
| `/sitemap.xml` | 200 but emits `http://localhost:3000` | `NEXT_PUBLIC_APP_URL` unset |
| `GET /api/pyqs/coverage` | **404** | Route does not exist; `api.pyqCoverage()` and `coverage-matrix-view.tsx` call it |

### 12.3 Root-cause analysis (hypothesis, to be verified with Vercel logs)

Both CBT catalogue routes and the NextAuth providers route fail while routes that do not touch NextAuth succeed. Every CBT route calls `getCbtIdentity()` → `getServerSession(authOptions)`. With NextAuth v4, a missing `NEXTAUTH_SECRET`/`AUTH_SECRET` makes `getServerSession` throw — producing exactly the generic 500 seen. A secondary possibility is schema drift (missing `ExamAttempt` table / new `Question` columns because production was never re-pushed after commits `089e279`/`dbb44dc`/`0e279b3`). Either way: **the new CBT feature set is deployed in code but is not operable on the live site.** The legacy mock system and demo-user data paths continue to work because they bypass NextAuth and the CBT tables.

## 13. Risk register (top findings)

1. **Live CBT is non-functional** (500) and login is broken — see §12.
2. **No authorization** on admin APIs; admin view reachable by any visitor (client-side only).
3. **No migration history**; `db:push --accept-data-loss` is the schema workflow — production drift is likely and unverifiable.
4. **`typescript.ignoreBuildErrors: true`** and `reactStrictMode: false` in `next.config.ts` — type errors can ship.
5. **`RATE_LIMIT_PER_MINUTE` is documented but unimplemented**; no rate limiting exists on exam or auth endpoints.
6. **Dual PYQ representations** (`Question` with PYQ metadata vs legacy `PYQ` model) and **dual pattern configuration** (`ExamCycle` DB model vs TS `ExamProfile` registry) — see 03.
7. Scratch/asset directories (`BUUK/`, `upload/`, `download/`, `tool-results/`, `.zscripts/`) committed to the repo; `z-ai-web-dev-sdk` dependency retained though unused by product code.
8. `userId` columns are not foreign keys; multi-user integrity is convention-based (`demo-user` default).

---
**Next:** `02-existing-exam-capabilities.md` (what the current examination features actually do), `03-gap-analysis.md` (classified gaps), `04-integration-architecture.md`, `05-implementation-roadmap.md`.
