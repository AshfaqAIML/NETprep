# 05 — Implementation Roadmap for the Unified CBT System

Sequencing rule: **stabilize the live environment first, then build platform capabilities, then content, then integrations.** Each phase has an explicit exit gate drawn from the project's own verification tooling (`bun run exam:test`, `exam:verify`, `exam:verify:cbt`, `exam:verify:flow`, `bun test tests/unit/`) plus a live-environment check. Nothing in any phase deletes or rewrites existing question banks, user data, or the legacy mock/practice/PYQ systems.

---

## Phase 0 — Live-environment stabilization (blocking everything)

**Goal:** make the deployed app behave like the repository says it should. No product code changes.

| # | Task | Files / touchpoints |
|---|---|---|
| 0.1 | Set `AUTH_SECRET` (+ OAuth secrets if used) in Vercel env; redeploy; verify `/api/auth/providers` → 200 | Vercel project settings (no repo change) |
| 0.2 | Diagnose remaining `/api/exams` 500 via Vercel function logs; if schema drift: baseline schema (see 1.1) then `prisma migrate deploy` | logs, `prisma/schema.prisma` |
| 0.3 | Run `bun scripts/verify-cbt-flow.ts` against the production DATABASE_URL (script self-cleans) to confirm lifecycle on live DB | `scripts/verify-cbt-flow.ts` |
| 0.4 | Set `NEXT_PUBLIC_APP_URL=https://netprep-sandy.vercel.app` (fixes sitemap `localhost`), review other missing env (`RATE_LIMIT…` deferred) | Vercel env |
| 0.5 | Record live pool counts from the now-working `/api/exams` availability payload (feeds Phase 2 planning) | none |

**Exit gate:** `/api/exams` 200 with catalogue JSON; sign-in works; `exam:verify:flow` passes against production DB; availability numbers recorded.

## Phase 1 — Platform: identity, banks, persisted profiles, migration discipline

**Goal:** the structural preconditions for a multi-exam, multi-bank CBT system.

| # | Task | Files / touchpoints |
|---|---|---|
| 1.1 | Baseline Prisma migrations (`prisma migrate diff --from-empty` → `000_init`), drop `--accept-data-loss` from non-local scripts, add `db:migrate:deploy` | `package.json`, new `prisma/migrations/` |
| 1.2 | Add `middleware.ts` (or shared guard helper): session + `role==='admin'` for `/api/admin/**` and the admin view entry | new `src/middleware.ts`, `src/lib/auth` |
| 1.3 | `QuestionBank` model + `Question.bankId` (nullable FK) + backfill mapping; bank-scoped pool loading; profiles get `metadata.bankCodes` | `prisma/schema.prisma`, `src/lib/cbt/question-pool.ts` |
| 1.4 | `ExamProfileRecord` persistence + `DbExamProfileRegistry` + one-time sync of TS profiles as seed rows; stop seeding `ExamCycle` (leave data) | schema, new `src/lib/cbt/profile-store.ts`, sync script |
| 1.5 | Auth-required mutations on `/api/exams/attempts/**` (real sessions; demo-user stays read-only) | `src/lib/cbt/candidate.ts`, exam routes |
| 1.6 | Rate limiting on auth + exam endpoints (`RATE_LIMIT_PER_MINUTE`) | new `src/lib/rate-limit.ts` + route wrappers |
| 1.7 | CI: GitHub Actions — `bun install`, lint, `tsc --noEmit`, `bun test tests/unit/`, the three `exam:verify*` scripts against a Postgres service container | new `.github/workflows/ci.yml` |

**Exit gate:** CI green including `exam:verify:cbt` on a bank-scoped pool; admin endpoints return 401/403 without a session (verified by curl); existing behaviour of catalogue/runner unchanged (regression run of `exam:verify:flow`).

## Phase 2 — Content completion (parallelizable workstreams)

**Goal:** every published profile becomes startable (availability = green).

| Stream | Tasks | Notes |
|---|---|---|
| 2a UGC NET | Approve the 395-question bank through the review queue (per-unit); author remaining units to ≥5 (P1) / ≥10 (P2) per unit with buffer; extend reviewed Hindi coverage batch-by-batch | Thresholds enforced by `availability.ts`; use `bun scripts/validate-ugc-bank.ts` per unit before import |
| 2b GATE CS | Create `content/gate-cs/` bank + authoring standard (MSQ/NAT rules, `nat` verification kind); author 10 GA + ≥10 EM + ≥45 CS (mixed 1/2-mark per `gate-cs-2027.ts` rules); import + review | Extend validator to be bank-generic |
| 2c GATE DA | Same pattern: 10 GA (shared with 2b) + ≥55 DS&AI questions (MSQ/NAT heavy per official pattern) | Pattern already registered; only content missing |
| 2d Future-exam readiness | Document "adding an exam" runbook: profile JSON → `exam:verify` → bank code → content authoring → review → publish | Mostly documentation of the existing path |

**Exit gate:** `exam:verify:cbt` shows every published profile `available: true` and assembles + all-correct-scores each paper (the script already asserts this end-to-end).

## Phase 3 — User-facing integration

**Goal:** CBT becomes part of each student's CS Prep life, not an island.

| # | Task | Files / touchpoints |
|---|---|---|
| 3.1 | `GET /api/exams/attempts` history endpoint + `exam-history-view.tsx` (+ hash route `#/exam/history`) | new route + view; reuse `states.tsx`, `Breadcrumbs` |
| 3.2 | Dashboard/analytics merge: CBT recent scores, best score, weak units (from `resultJson.units`), time management; legacy mocks keep their cards | `src/app/api/dashboard`, `analytics`, `dashboard-view.tsx`, `analytics-view.tsx` |
| 3.3 | Catalogue UX: exam-family grouping (UGC / GATE), availability progress bars per unit (data already in the payload), "continue attempt" entry on the home dashboard | `mock-tests-view.tsx`, `home-view.tsx` |
| 3.4 | Fix `api.pyqCoverage` (add `/api/pyqs/coverage` or repoint the client) — restores the coverage-matrix view | new route or `src/lib/api.ts` |
| 3.5 | Rename/clarify navigation ("Examinations" grouping) once GATE content is live | `header.tsx`, `footer.tsx` |

**Exit gate:** a signed-in student can start, resume, submit, review, and see history + trends on the dashboard; coverage matrix loads.

## Phase 4 — Admin console & operations

| # | Task | Files / touchpoints |
|---|---|---|
| 4.1 | Admin "Exam Profiles" tab: list/validate/publish/retire profile versions (uses `inspectExamProfile`, `ExamProfileRecord`) | `admin-view.tsx` + new endpoints from 04 §10 |
| 4.2 | Admin "Banks" tab: per-bank counts, availability rollups, review-queue filters | `admin-view.tsx`, `/api/exams/admin/banks` |
| 4.3 | Dry-run assembly tool (`buildCbtPaper` without creating an attempt) for QA of new profiles/banks | `POST /api/exams/admin/dry-run` |
| 4.4 | Optional mock-test generation: named generated mocks = profile + custom section counts → attempt flow (engine boundary explicitly reserved this) | extends `catalogue.ts` |
| 4.5 | Ops hardening: attempt-abandon endpoint, basic integrity counters (blur/copy events, audit-only), email notifications on submit (adapter exists) | `attempt.ts` (additive), email adapter |

**Exit gate:** an admin can onboard a new exam end-to-end without a code deploy (profile + bank + content + publish), and QA can dry-run it.

## Phase 5 — Standalone / hardened deployment options

| # | Task |
|---|---|
| 5.1 | Feature flags `NEXT_PUBLIC_CBT_ENABLED`, bank visibility flag; standalone mode = same image, study-content views off |
| 5.2 | Docker/VPS standalone runbook (existing Dockerfile + Postgres + Caddy) verified with a seeded bank |
| 5.3 | Load/soak test of concurrent attempts (heartbeat + autosave) against the Vercel project; tune rate limits |
| 5.4 | Backup/restore drill: `pg_dump`/restore of `Question`, `ExamProfileRecord`, `ExamAttempt` (README already documents the commands) |

---

## Files likely requiring modification (consolidated)

**Existing files (modify):**
- `package.json` — migrate scripts, remove destructive push, CI-friendly test targets
- `prisma/schema.prisma` — additive: `QuestionBank`, `Question.bankId`, `ExamProfileRecord` (all nullable/defaulted — zero destructive change)
- `src/lib/cbt/question-pool.ts` — bank scoping (signature-compatible default)
- `src/lib/cbt/candidate.ts`, `src/app/api/exams/**` routes — auth guards, history endpoint
- `src/components/views/mock-tests-view.tsx`, `dashboard-view.tsx`, `analytics-view.tsx`, `home-view.tsx`, `admin-view.tsx`, `header.tsx`/`footer.tsx` — UX integration (Phase 3/4)
- `src/app/api/dashboard/route.ts`, `src/app/api/analytics/route.ts` — CBT aggregates
- `src/lib/api.ts` — new client methods; fix `pyqCoverage`
- `next.config.ts` — remove `ignoreBuildErrors` after scaffold exclusions verified
- `.env.example` — new flags documented

**New files:**
- `src/middleware.ts` (or `src/lib/route-guard.ts`), `src/lib/rate-limit.ts`
- `src/lib/cbt/profile-store.ts`, `src/app/api/exams/attempts/route.ts` history (GET), `/api/exams/admin/*`, `/api/pyqs/coverage`
- `src/components/views/exam-history-view.tsx`
- `prisma/migrations/**` (baseline + phase migrations), `scripts/sync-exam-profiles.ts`
- `content/gate-cs/**`, `content/gate-da/**` (+ bank-generic validator extension in `scripts/`)
- `.github/workflows/ci.yml`

**Explicitly NOT modified:** `src/lib/exam/**` (engine contract stays; only new profile files are added), the legacy mock-test routes/models (display integration only), existing question banks and seeds, `src/lib/store.ts` navigation model.

## Implementation sequence (dependency-ordered)

```
Phase 0 (ops only)
   └─→ Phase 1.1–1.2 (migrations + guards)   ──→ 1.3 banks ──→ 1.4 profiles ──→ 1.5–1.7
        Phase 2a/2b/2c content (can start in parallel with 1.3/1.4; blocked only by review-queue tooling)
   └─→ Phase 3 (needs 1.x + at least one green profile from 2a/2b)
   └─→ Phase 4 (needs 1.4 + 2 progress), Phase 5 last
```

**Global quality bar (every phase):** `bun run lint` + `tsc --noEmit` clean; `bun test tests/unit/` green; `exam:verify`, `exam:verify:cbt`, `exam:verify:flow` green (the last two against a Postgres DB with the phase's content); manual smoke of catalogue → instructions → runner → submit → result → history for one UGC and one GATE profile.

## Risk register (top items and mitigations)

| Risk | Mitigation |
|---|---|
| Live 500s persist after AUTH_SECRET fix (schema drift) | Phase 0.2 baseline-then-migrate; `verify-cbt-flow` against prod; keep a pre-change `pg_dump` |
| Review-queue approval bottleneck for 395 questions | Batch-approve tooling in admin console (Phase 4 can pull this earlier if needed); unit-filtered import already supported |
| Hindi translation capacity | Ship with English-only Paper II (already the profile default); per-question fallback is already graceful |
| Vercel function limits under 3-hour attempts | Heartbeat/autosave already chunk requests; Phase 5.3 load test decides; Docker standalone is the fallback |
| Schema growth vs no migration history | Phase 1.1 makes all future changes reviewable SQL; CI runs migrate on a fresh DB |
| Accidental bank cross-contamination (e.g., UGC aptitude questions in GATE GA) | Bank scoping + `gateSection` tagging conventions + dry-run assembly QA (Phase 4.3) |
