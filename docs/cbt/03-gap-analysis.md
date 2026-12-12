# 03 — Gap Analysis for the Unified CBT System

**Classification scheme (as required):**
- **A — Implemented and verified** (code exists, covered by tests/verification scripts, evidence cited)
- **P — Partially implemented** (exists but incomplete in scope, data, or wiring)
- **I — Present but architecturally insufficient** (exists but cannot carry the target workload; must be reworked rather than extended)
- **M — Entirely missing**
- **V — Requires verification in a live environment** (cannot be confirmed from source alone)

Target capabilities come from the brief: UGC NET Paper I & II, GATE CS&IT, GATE DA&AI, future examinations, multiple independent question banks, configurable patterns & marking rules, standalone and integrated deployment, existing NETPrep accounts & dashboard integration.

---

## 1. Master capability matrix

| # | Capability | Class | Evidence |
|---|---|---|---|
| 1 | Configurable exam patterns as data (sections, marks, timing, navigation, languages) | A | `src/lib/exam/types.ts`, 6+20 shipped profiles, `tests/unit/exam-config.test.ts` |
| 2 | Official UGC NET P1/P2 patterns (150/300/180, bilingual P1) | A | `ugc-net-dec-2026*.ts`, verified invariants in `exam-config.test.ts` |
| 3 | Official GATE CS 2027 pattern incl. −1/3, −2/3, MSQ exact-match, NAT tolerance | A | `gate-cs-2027.ts`, `scoring.ts` fractions, `exam-scoring.test.ts` |
| 4 | GATE DA 2027 pattern | A (pattern) / M (content) | `gate-da-2027.ts`; 0 DS questions exist |
| 5 | Server-authoritative timing, expiry, idempotent finalization | A | `src/lib/cbt/attempt.ts`, `verify-cbt-flow.ts` |
| 6 | Frozen paper snapshots; answer keys never sent to browser pre-submit | A | `paper-builder.ts`, `sanitizePaper`, flow test asserts no leakage |
| 7 | Attempt resume (URL hash + localStorage), heartbeat | A | `client.ts`, `exam-runner-view.tsx`, flow test |
| 8 | Deterministic, coverage-balanced paper assembly | A | `selection.ts` (round-robin by topic, verified-first) |
| 9 | Content-availability gating per profile | A | `availability.ts`, surfaced as "upcoming" cards |
| 10 | Bilingual (Hindi) delivery with reviewed-translation fallback | P | `QuestionTranslation` model + engine path; only 26 reviewed translations; Paper II English-only by design |
| 11 | UGC NET full-paper question content | **P → insufficient** | Curated seed covers 9/20 units partially (needs 5/Q P1-unit, 10/Q P2-unit in **all** units); 395-question bank sits in `status:'review'` pending approval |
| 12 | GATE CS question content (10 GA + 10 EM + 45 CS) | P | Seeded: 0 GA, 5 EM, 5 CS |
| 13 | GATE DA question content (10 GA + 55 DS) | M | Nothing exists; availability note says "in preparation" |
| 14 | Authoring standard + machine verification harness for bank production | A (UGC) / M (GATE) | `content/ugc-net/AUTHORING.md`, `validate-ugc-bank.ts` — scoped to UGC single-response only; no GATE MSQ/NAT authoring standard |
| 15 | Review queue workflow (import → review → publish) | A (API) / P (UI) | `/api/admin/questions/review`; `admin-review-queue.tsx` exists but the admin area is public (see #23) |
| 16 | Question dedup & provenance | A | `fingerprint` unique, `PYQSource`/`ExamPaper` registries, `verificationStatus` |
| 17 | Exam results with section/unit breakdowns, exact rationals, per-question review | A | `ExamScoreResult`, `resultJson`, `exam-result-view.tsx` |
| 18 | Attempt history UI ("my attempts", trends across attempts) | M | No list view; results reachable only via hash URL or post-submit; `ExamAttempt` not queried by any view except active-attempt lookup |
| 19 | CBT analytics integrated into student dashboard | M | `dashboard-view.tsx`/`analytics-view.tsx` use legacy `Attempt`/`MockTestAttempt` data only |
| 20 | Multiple independent question banks (per-exam isolation of pools) | I | Single global `Question` pool; separation only via `paper`/`syllabusUnit`/`gateSection` fields — no bank entity, no per-bank ownership/versioning |
| 21 | Pattern configuration persisted in DB with admin editing | I / M | Engine profiles are code; `ExamCycle` DB model is a dormant parallel path (conflict, see §3.1); no profile admin UI |
| 22 | Mock-test generation (named mock sets from pool) | M | Explicitly out of engine scope; legacy `MockTest` is hand-seeded |
| 23 | Authorization (admin roles, protected routes) | M | `User.role` exists but no route/view enforces it; `/api/admin/*` public (verified live 200); no middleware |
| 24 | Authentication working in production | V → **broken** | `/api/auth/providers` 500 live; register 201; code is sound locally |
| 25 | CBT endpoints working in production | V → **broken** | `/api/exams` 500 live (catalogue + detail); causes: missing `AUTH_SECRET` (getServerSession throws) and/or schema drift (no migrations) |
| 26 | Existing accounts & demo-user coexistence | P | `getCurrentUserId` fallback works; but `userId` is an untyped string (no FK), CBT + dashboard read different data silos |
| 27 | Standalone deployment path (Docker/VPS) | A | Dockerfile, compose, Caddyfile, standalone output, provider adapters |
| 28 | Integrated deployment (current Vercel app + CBT in one) | P | Single app already; but CBT is inoperable live (see #25) |
| 29 | Rate limiting on exam/auth endpoints | M | `RATE_LIMIT_PER_MINUTE` documented, never referenced in `src/` |
| 30 | Database migration discipline | I | No `prisma/migrations/`; `db:push --accept-data-loss` is the workflow; Postgres-only `@db.Text` columns vs stale SQLite default |
| 31 | CI/CD pipeline | M | No `.github/`; quality gates are local scripts (`exam:test`, `exam:verify*`) |
| 32 | Scheduling / exam windows / attempts limits | M | One active attempt per profile enforced; no windows, attempt-count limits, or scheduling |
| 33 | Anti-cheat beyond basics | P | Answer-key sanitization, server timing, cross-user isolation, acknowledgement gate; no tab-blur tracking, no copy/paste lock, no full-screen enforcement |
| 34 | Proctoring (photo/identity, lockdown) | M | Not present (may be out of scope) |
| 35 |PYQ coverage matrix view | I (data broken) | `coverage-matrix-view.tsx` calls non-existent `/api/pyqs/coverage` → 404 live |
| 36 | Sitemap/SEO correctness | I | `sitemap.ts` emits `http://localhost:3000` live (`NEXT_PUBLIC_APP_URL` unset) |
| 37 | Type-safety of the shipped product | I | `next.config.ts` `ignoreBuildErrors: true`; `reactStrictMode: false` |

## 2. Detail by classification

### A — Implemented and verified (do not rebuild)
1. **Exam configuration engine** — pure, versioned, immutable, Zod + semantic validation, exact rational scoring, registry with effective dates. Extend via new profiles; never fork per exam family.
2. **CBT attempt lifecycle** — frozen snapshots, server timing, idempotent submission, expiry finalization on read, heartbeat, resume, sanitization, cross-user 404 isolation. All asserted by `scripts/verify-cbt-flow.ts`.
3. **Paper assembly** — deterministic selection with topic round-robin, availability gating, pre-delivery paper validation.
4. **CBT runner/instructions/result UI** — production-quality components (palette, bilingual toggle, KaTeX/code/table rendering, MSQ/NAT inputs, submit confirmation).
5. **UGC bank authoring standard + validation harness + review-queue import.**
6. **Verification gates** — `exam:test`, `exam:verify`, `exam:verify:cbt`, `exam:verify:flow` (all documented in `package.json`).

### P — Partially implemented
1. **UGC question content** — a 395-question original bank exists but is locked in `status:'review'`; the curated CBT seed (45 Q) covers 9/20 units partially. The blockers are editorial (approve/import batches, author remaining units), not architectural.
2. **GATE CS content** — 10 of 65 required questions (EM 5/10, CS 5/45, GA 0/10).
3. **Bilingual delivery** — pipeline is complete; reviewed Hindi content is scarce (26 questions).
4. **Review-queue UI** — `admin-review-queue.tsx` exists but sits in an unauthenticated admin area.
5. **Dashboard integration** — student dashboard exists (recharts, progress rings, streaks) but reads only legacy attempt data; no `ExamAttempt` aggregation.
6. **Deployment** — Docker/VPS paths complete; Vercel deployment is live and healthy at the platform level, but the CBT subset 500s.

### I — Present but architecturally insufficient
1. **Single global question bank.** All questions live in one `Question` table with no bank entity. For "multiple independent question banks" (UGC vs GATE vs future exams; possibly licensed third-party banks), selection currently relies on field conventions (`paper`, `syllabusUnit`, `gateSection`) that will not scale to bank-level ownership, per-bank publishing rules, or per-bank quality metrics. Needs an additive bank dimension, not a new table of duplicated questions.
2. **Pattern configuration split-brain.** `ExamCycle` (DB, admin-editable, dormant) vs `ExamProfile` (TS, active, immutable). Two sources of truth for "the exam pattern"; the DB model was built for the legacy mock era. The unified system must pick one canonical store (see 04 §4) or the split will produce contradictory UI.
3. **Legacy mock-test engine.** Hand-maintained `MockTest` sets, hardcoded +2 scoring, client-side timing, demo-user identity. It cannot represent sections, MSQ/NAT, negative marking, or resume. Keep it for backward compatibility, but do not extend it; new mocks must be generated through the CBT engine.
4. **Dual PYQ representations.** `Question` (enriched) vs standalone `PYQ` model. The PYQ Library still queries the legacy table while the CBT pool uses the enriched one — same concept, two models, drift risk. Consolidation plan required (read-path unification, then migration).
5. **`userId` as an untyped string.** No FK to `User`; identity integrity is conventional. Any multi-user exam product (results history, leaderboards, per-user banks) needs at least a disciplined accessor, ideally referential integrity.
6. **No migrations + `--accept-data-loss` push workflow.** Acceptable for a demo, disqualifying for a system that must evolve schema across environments.
7. **SPA-only routing.** One route for 38 views: no deep links (except CBT hash), no server rendering of content pages, weak SEO for study content. Fine for the exam runner; the unified product should at least keep the CBT hash-router convention and consider route-level splitting for new public pages.
8. **Coverage-matrix data path** (`api.pyqCoverage` → 404) — the view exists, the endpoint doesn't.

### M — Entirely missing
1. GATE DA question bank (0 questions) and GATE GA bank (0 questions).
2. GATE-oriented authoring standard (MSQ/NAT authoring + machine verification kinds for MSQ/NAT).
3. Exam attempt history UI and cross-attempt analytics (trend, percentile-like rollups, weak-unit tracking from CBT results).
4. Admin exam-configuration UI (profile editor, pattern versioning UI, paper preview, "assemble dry-run" tool).
5. Mock-test **generation** (auto-assembled mocks with a target profile + custom blueprint).
6. Authorization layer: role middleware/guards for admin APIs and the admin view; session-based identity on every user-scoped mutation.
7. Rate limiting; exam scheduling/windows; attempt-count policies.
8. CI/CD (GitHub Actions) running lint, tsc, unit tests, and the three verify scripts.
9. Exam notifications/emails (email adapter exists but no exam-driven events).
10. Result export (certificate-style PDF, CSV analytics export) — not requested, listed for completeness.

### V — Requires verification in a live environment
1. **Root cause of `/api/exams` 500** (and `/api/exams/[code]`). Primary hypothesis: missing `AUTH_SECRET` on Vercel makes `getServerSession` throw inside `getCbtIdentity()` (NextAuth v4 behaviour); the same misconfiguration is independently evidenced by `/api/auth/providers` → 500. Secondary hypothesis: production DB was never re-pushed after the CBT schema changes (no migrations ⇒ drift). Distinguishing test: set `AUTH_SECRET`, redeploy, re-probe; then inspect Vercel function logs; then compare `prisma db push` diff against the live DB.
2. **Actual deliverable-pool counts in production** — whether the 804 live questions include published (approved) rows with valid CBT metadata (`responseType`, keys, syllabusUnit) for all 20 UGC units. The catalogue's availability payload is the intended source and is currently unreachable.
3. **Which seed scripts were run against production** (admin/stats shows 804 questions vs 45 in the CBT seed ⇒ other banks were imported; provenance of the 697 practice rows should be confirmed).
4. **Vercel function behaviour under 3-hour attempts** — heartbeat (30 s) and autosave keep requests short, but verify serverless timeouts/wake behavior for long idle→resume flows.
5. **`verify-cbt-flow.ts` against the production database** (it is safe — creates and deletes only its own attempts) once auth is fixed, to confirm the live schema matches the repo.
6. **Hindi rendering in production fonts** (KaTeX + Devanagari in the runner).

## 3. Conflict inventory (must be resolved before any schema change)

| # | Conflict | Models/files involved | Resolution direction (decided in 04/05) |
|---|---|---|---|
| 3.1 | Two pattern-configuration stores | `ExamCycle` (DB, dormant) vs `ExamProfile` (TS, active) | Single canonical store; TS profiles become seed data for a persisted, versioned profile entity |
| 3.2 | Two PYQ models | `PYQ` vs `Question`(isPYQ/provenance fields) | `Question` is canonical; `PYQ` becomes read-compat view then migrates |
| 3.3 | Two mock systems | `MockTest*` + `/api/mock-tests/submit` vs `ExamAttempt` + `/api/exams` | Keep legacy read-only; generate new mocks through CBT engine; migrate legacy attempts for analytics only |
| 3.4 | Two exam "paper" concepts | `ExamPaper` (PYQ provenance registry, e.g. `2024-06-cs-p2-s1`) vs CBT `paperJson` snapshot | Rename concept in code/docs (provenance paper vs delivered paper); no schema change needed if naming is disciplined |
| 3.5 | Identity: string userId vs User FK | all user-scoped models | Introduce FK-compatible column via migration while preserving string values |
| 3.6 | Admin surface vs public surface | `/api/admin/*` unauthenticated vs `User.role` unused | Middleware/route guards before any admin expansion |
| 3.7 | SQLite default vs Postgres schema | `.env.example` DATABASE_URL vs `@db.Text` columns | Drop the SQLite path for CBT-bearing deployments; document Postgres-only |

## 4. Requirements coverage verdict (brief)

- **UGC NET Paper I & II:** engine ready; content is the gap (bank approval + per-unit completion + Hindi scale-up).
- **GATE CS&IT:** engine + pattern ready; GA/CS/EM banks needed; MSQ/NAT authoring standard needed.
- **GATE DA&AI:** pattern ready; everything content-side missing.
- **Future examinations:** the profile-driven engine is the right foundation; DB-backed profiles + bank isolation make new exams a configuration+content exercise.
- **Multiple independent banks:** currently impossible without field-level conventions; needs the bank dimension (04 §5).
- **Configurable patterns/marking:** satisfied in code; unsatisfied operationally (no admin UI, no persistence).
- **Standalone & integrated deployment:** Docker/VPS path exists; the unified CBT must remain inside the same Next.js app (integrated) while keeping the engine pure so a standalone exam service can wrap it later.
- **Existing accounts & dashboard integration:** auth code exists but is broken live; dashboard reads legacy data only; both are integration tasks, not rebuilds.

**Bottom line:** the engineering core of the Unified CBT System already exists and is of production quality. The gaps are (1) operational correctness in the live environment, (2) content volume and GATE authoring capability, (3) bank isolation + profile persistence, (4) the identity/authorization layer, and (5) surfacing CBT history/analytics to users. None of these requires replacing the engine — all are additive.
