# 04 — Integration Architecture for the Unified CBT System

**Design premise (from the gap analysis):** the examination core (`src/lib/exam` + `src/lib/cbt`) is sound and must be *reused and wrapped*, not rebuilt. Every proposal below is additive to the existing app and its accounts, navigation, and dashboard. Nothing here duplicates `User`, `Question`, or the attempt models.

---

## 1. Architectural principles

1. **One engine, many exams.** All pattern differences remain data in `ExamProfile`. No code path may branch on `family === 'UGC_NET'` outside the profile factories (this discipline already exists — keep it).
2. **Additive schema only.** No existing table is dropped, renamed, or repurposed. Conflicts from 03 §3 are resolved by introducing *new* canonical structures and migrating read-paths.
3. **Existing assets preserved.** The legacy mock system, practice engine, PYQ library, notes/books/planner, and all seeded question banks remain intact and continue to serve.
4. **Integrated-first, standalone-capable.** The Unified CBT ships inside the Next.js app (existing accounts, dashboard, nav). The pure engine + a thin service layer keep a standalone deployment (separate exam-only instance or future service split) possible without rewrites.
5. **Server authority.** Timing, scoring, and answer keys stay on the server (already true — enforce it in review of any new code).

## 2. Target module architecture

```
┌────────────────────────── Next.js app (integrated) ──────────────────────────┐
│ UI layer (SPA shell, src/components)                                          │
│   mock-tests-view (CBT catalogue) · exam-instructions/runner/result           │
│   + NEW: exam-history-view · admin exam-console · dashboard CBT widgets       │
│                                                                              │
│ API layer (src/app/api)                                                      │
│   /api/exams/** (existing)  +  /api/exams/admin/**  +  /api/exams/attempts    │
│   (history list)   [all guarded by auth + role]                               │
│                                                                              │
│ Service layer (src/lib/cbt/** — existing, extended)                          │
│   catalogue · attempt · paper-builder · selection · availability             │
│   + bank-scoped question-pool · profile-store · history/analytics rollups     │
│                                                                              │
│ Pure engine (src/lib/exam/** — unchanged contract)                           │
│   profiles → registry → blueprint → paper → scoring (exact fractions)        │
└──────────────────────────────────────────────────────────────────────────────┘
        │ Prisma (PostgreSQL, migrations from now on)
        ▼
   Question banks (bank-scoped) · Exam profiles (persisted, versioned)
   ExamAttempt (existing) · Users (existing)
```

**Standalone mode** = same service layer + engine deployed as a separate Next.js app (or the same Docker image) pointed at the same Postgres, with study-content views disabled by feature flag. Nothing in the engine/service layer depends on study-content views, so this is configuration, not code.

## 3. Identity & authorization architecture

- **Keep** NextAuth v4 + JWT + `getCurrentUserId` demo fallback for read-only public areas.
- **Add** `src/middleware.ts` (or per-route guards in a shared `requireRole()` helper in `src/lib/cbt/http.ts`):
  - `/api/admin/**` and the admin view: require session with `role === 'admin'` (role already on the JWT via existing callbacks).
  - `/api/exams/attempts/**` mutations: require a real session (CBT attempts must not silently run as demo-user once accounts are live); catalogues may stay public-readable.
- **Migration of identity:** introduce `ExamAttempt.userId` FK-compatibility by (a) keeping the string column, (b) adding a nullable `userRelation` later — values are already real `User.id`s when signed in. Do **not** mass-rewrite `userId` columns in phase 1.
- **Candidate ID:** keep the deterministic `NETP-YYYY-NNNNNN` display roll number; it is already stable per user.

## 4. Examination pattern configuration (resolving conflict 3.1)

- **Canonical store:** a new `ExamProfileRecord` table (additive) holding the full validated `ExamProfile` JSON (Zod-checked on write), plus columns `code`, `version`, `status`, `effectiveFrom/To`, `family`, `subjectCode`, `source` (`'seed' | 'admin'`).
- **Seeding:** the existing TS profiles in `src/lib/exam/profiles/` become the seed source (a one-time sync script registers them as `source:'seed'`). New/updated patterns are authored in the admin console and validated with `validateExamProfile` before insert — the *engine types remain the single schema*.
- **Runtime:** a `DbExamProfileRegistry implements` the same lookup surface as `ExamProfileRegistry.resolve/get` (cache per request; immutable after load). `ExamAttempt` already denormalizes `profileCode+version`, so frozen attempts stay explainable.
- **Retirement of `ExamCycle`:** stop seeding it; leave the table read-compatible; migrate `about-exam-view` statics to `ExamInfo` content. (No deletion.)

## 5. Multiple independent question banks (resolving gap #20)

- **Additive dimension:** `QuestionBank` table (`id`, `code` e.g. `ugc-net-original`, `gate-cs-original`, `family`, `subjectCode`, `description`, `status`, `createdAt`). `Question` gains a nullable `bankId` (FK, default `null` = legacy/global pool). Backfill: one UPDATE mapping existing rows by `examName/paper/gateSection` conventions — never a delete.
- **Pool scoping:** `loadCbtQuestionPool(profile)` gains a bank filter resolved from the profile's `metadata.bankCodes` (profiles without banks keep today's global behaviour — zero regression).
- **Per-bank governance:** availability, counts, and admin stats group by bank; the review queue filters by bank; the authoring harness (`content/<bank>/AUTHORING.md` convention) extends the `content/ugc-net` pattern to `content/gate-cs` etc. with per-bank validators.
- **Why not separate tables per bank:** the CBT engine, admin tooling, dedup fingerprinting, translations, and review queue are all written against the single `Question` model; a bank column preserves every existing behavior while enabling isolation, per-bank publishing, and per-bank quality metrics.

## 6. Content completion architecture (the real product gap)

- **UGC NET:** approve/import the 395-question bank through the existing review queue; author the remaining units to the existing thresholds (5 per P1 unit, 10 per P2 unit minimum, with buffer for variants); scale reviewed Hindi via the existing `QuestionTranslation` path (fallback already safe).
- **GATE CS/DA:** new `content/gate-*` banks + an extended authoring standard covering **MSQ** (exact-match keys, no partial credit per current engine semantics) and **NAT** (value + tolerance + precision, machine-verifiable by construction — the numeric answer IS the verification). Section tagging via existing `gateSection`; GA questions need a small dedicated bank (aptitude-tagged, not UGC Paper-I units — `GENERAL_APTITUDE_UNITS` heuristic in `question-pool.ts` already anticipates this but real GA content should use `gateSection:'general-aptitude'`).
- **Verification harness:** extend `scripts/validate-ugc-bank.ts` into a bank-generic validator (same kinds; add `nat` kind = numeric self-check; MSQ = option-set integrity rules).

## 7. Attempt history & analytics integration (resolving gaps #18/#19)

- **New endpoint:** `GET /api/exams/attempts?profileCode=&limit=` (auth-required) listing the user's `ExamAttempt` rows (totals already denormalized on the row — cheap query, index `[userId, createdAt]` exists).
- **New view:** `exam-history-view.tsx` following existing conventions (Breadcrumbs, states.tsx, table) — deep-linkable via the existing hash router (`#/exam/history`).
- **Dashboard merge:** extend `/api/dashboard` and `/api/analytics` to aggregate `ExamAttempt` (mock-average already displayed; add CBT recent-scores trend, best score, weak units from `resultJson.units`, time management). Reuse existing recharts components; no new chart library.
- **Legacy coexistence:** legacy `MockTestAttempt` data stays visible in history with a "sectional mock" badge; no data migration is required for display.

## 8. Security architecture

1. **Middleware/route guards** for admin (§3) — the top operational risk found in the audit.
2. **Rate limiting:** implement the documented `RATE_LIMIT_PER_MINUTE` (in-memory token bucket keyed by IP+route for Vercel; acceptable at current scale) on `/api/auth/*` and `/api/exams/attempts*`.
3. **Exam integrity:** keep the existing guarantees (sanitized papers, server timing, idempotent submit). Optional low-cost additions: submit-window validation (already implicit via expiry), duplicate-tab detection via heartbeat versioning, basic copy/blur event counting stored on the attempt (audit-only, not blocking).
4. **Secrets:** `AUTH_SECRET` mandatory in production (NextAuth init must be hard-fail-fast at boot with a clear log, not a per-request 500); rotate `DEMO_ADMIN_*` out of production.
5. **Type gate:** remove `ignoreBuildErrors` once the known scaffold errors are excluded properly in `tsconfig` (they already are, per AUTHORING.md notes).

## 9. Data & deployment architecture

- **Postgres-only** for the CBT dataset (schema already uses `@db.Text`). Document SQLite as dev-only for study content, or drop it entirely.
- **Migrations:** adopt `prisma migrate` — baseline the current schema (`migrate diff` → initial migration), then every change is a reviewed SQL file. `db:push --accept-data-loss` removed from all scripts except a local-dev alias.
- **Connection handling:** Vercel serverless + Prisma needs a pooled connection (Neon pooler / PgBouncer URL in `DATABASE_URL`, `DIRECT_URL` for migrations — both already documented in `.env.example`/README).
- **Environment promotion:** staging Vercel deployment sharing the repo; `AUTH_SECRET`, `DATABASE_URL`, `NEXT_PUBLIC_APP_URL` set in all environments; sitemap fixed by `NEXT_PUBLIC_APP_URL`.
- **Docker/VPS standalone:** existing Dockerfile/compose unchanged except Postgres URL; health endpoint already probes DB.
- **Feature flags:** `NEXT_PUBLIC_CBT_ENABLED` (kill-switch for the exam area) and `EXAM_CONTENT_BANKS` (bank codes visible in catalogue) — graceful-degradation consistent with the provider-adapter philosophy.

## 10. API evolution (all additive)

| Existing (unchanged) | New |
|---|---|
| `GET /api/exams` (catalogue; bank-scoped) | `GET /api/exams/attempts` (my history) |
| `GET /api/exams/[code]` | `GET/POST /api/exams/admin/profiles` (+`[id]` PUT with version bump) |
| `POST /api/exams/attempts` (+ ack payload) | `POST /api/exams/admin/dry-run` (assemble + validate without creating an attempt — reuses `buildCbtPaper`) |
| `GET/PUT /api/exams/attempts/[id]`, `/heartbeat`, `/submit`, `/result` | `GET /api/exams/admin/banks` (per-bank counts/availability rollups) |
| `/api/admin/questions`, `/review` (auth added) | `POST /api/exams/attempts/[id]/abandon` (explicit abandon already modelled by status) |

## 11. UI integration points (existing conventions preserved)

- Entry remains the **Mock Tests** nav item → CBT catalogue; consider renaming the view heading to "Examinations" once GATE profiles have content (config-driven, not code).
- All new views reuse: `Breadcrumbs`, `states.tsx` (LoadingState/ErrorState/EmptyState), shadcn/ui, `source-badge`, toast via sonner, dark-mode classes.
- CBT deep links keep the `#/exam/...` hash scheme (documented resume semantics unchanged).
- Admin console: extend `admin-view.tsx` tabs with "Exam Profiles" and "Banks" tabs (the 6-tab shell already supports it).

## 12. What this architecture deliberately does NOT do

- Does **not** create a second user, question, or attempt model (rules from the brief).
- Does **not** migrate or delete the legacy mock-test or PYQ systems in the first phases (display-level integration only; a later, explicitly-scoped consolidation of the `PYQ` table may follow the same additive pattern once the unified system is live).
- Does **not** introduce a new service, queue, or database technology — Postgres + Next.js API routes + the pure engine cover the required scale (single-institution CBT with hundreds, not tens of thousands, of concurrent candidates). If a future proctored/high-stakes deployment needs websocket invigilation, the `examples/websocket` scaffold and the standalone-mode service split are the growth path.
- Does **not** alter the scoring engine's semantics (exact fractions, GATE/UGC rules) — they are tested and verified; new exams arrive as new profile data.
