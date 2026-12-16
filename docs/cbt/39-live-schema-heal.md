# 39 — Live Deployment Schema Heal: "Dashboard unavailable" Incident

**Date:** 2026-12-16 · **Type:** Incident fix / deployment hardening ·
**Status:** Fixed in `main`; verified against production

Companion documents: `36-production-release-integration.md` (release gates),
`PRODUCTION-DEPLOYMENT.md` §3 (the step this incident made automatic),
`QUESTION-BANK-GUIDE.md` §4 (content pipeline used to validate the fix).

---

## 1. Symptom

On the live deployment (`https://netprep-sandy.vercel.app/`), the candidate
dashboard rendered:

> **Dashboard unavailable** — The examination service could not complete
> the request — [Retry]

Direct probes against the deployment isolated the blast radius exactly:

| Endpoint group | Result |
| --- | --- |
| `/api/health`, `/api/subjects`, `/api/planner`, `/api/analytics`, `/api/mock-tests`, `/api/pyqs/*` | **200 OK** (pre-CBT era tables) |
| `/api/exams`, `/api/exams/dashboard`, `/api/exams/history`, `/api/cbt/v1/*` | **500** — `The examination service could not complete the request` |
| `/api/cbt/ops/health` | **500, empty body** (no `try/catch` around `queueDepth()`) |
| `/api/questions` | **500** (`Question` gained CBT-era columns the DB lacked) |

The empty-body 500 on the ops probe was the diagnostic key: its handler
does nothing except `SELECT 1` (which the main health check proves works)
and `db.cbtJob.count()` — so the crash had to be the `CbtJob` table itself.

## 2. Root cause

The deployment's PostgreSQL database was provisioned from the repository's
**August baseline**: it contained only the `0_init` migration (subjects,
topics, questions, PYQs, mock tests, planner — which is why all of those
endpoints still worked, including live PYQ stats of 107 questions).

The nine CBT-era migrations were **never applied** to it, because the
deployment pipeline ran only `prisma generate && next build` — the
database schema was promoted manually at first provisioning and then never
again. Every subsequent `git push` deployed *code* that expected tables
(`ExamDefinition`, `ExamAttempt`, `CbtJob`, `QuestionBank`, …) the database
never received.

Reproduced locally with a byte-for-byte identical failure signature:

```
$ DATABASE_URL=…netprep_stale bun scripts/probe-dashboard.ts
PROBE_FAILED
error code: P2021
error message: The table `public.ExamDefinition` does not exist in the
current database.
```

…where `netprep_stale` is a database with only `0_init` applied — after
`prisma migrate deploy` the same probe returns `PROBE_OK`.

## 3. Fix

### 3.1 Schema sync as a deploy step

`package.json` `build` now runs the migration exactly as
`PRODUCTION-DEPLOYMENT.md` §2 always prescribed — automatically, on every
deployment, with a tolerance chain so a database hiccup can never take the
whole site dark:

```json
"build": "prisma generate && (prisma migrate deploy ||
        prisma db push --skip-generate ||
        echo 'WARN: schema sync deferred — database not reachable from the build') && next build && …"
```

Behaviour of the chain:

| Situation | Result |
| --- | --- |
| Database reachable, migrations pending | `migrate deploy` applies them (production case — 9 pending) |
| Database reachable, `_prisma_migrations` bookkeeping missing/drifted (a `db push`-provisioned database) | `migrate deploy` refuses; **`db push` realigns** the schema additively |
| Database unreachable | Warning in the build log; **build continues** and serves the previous schema rather than failing the deploy |

All nine CBT migrations are purely additive (no `DROP TABLE`, no
`DROP COLUMN`; verified by scan and by `prisma migrate diff` between the
migrations and `schema.prisma`, which is empty), so both paths converge on
the identical schema without any data risk. The August content
(subjects, 107 PYQs, mock tests, planner tasks, practice questions) is
preserved: the only `Question` column the migrations add is nullable
`bankId`, and `status` has carried `DEFAULT 'published'` since `0_init`,
so every legacy question is immediately allocatable via the legacy pool
(`bankId IS NULL` stays deliverable to every profile — see
`question-pool.ts`).

A standalone alias exists for operators: `npm run db:sync:schema`.

### 3.2 Ops probe script

`scripts/probe-dashboard.ts` runs the dashboard's actual reads
(`examDefinition`, `examAttempt`, `examRegistration`, `cbtJob`) against any
`DATABASE_URL` and prints the raw Prisma error — the tool used to pin this
incident and useful for any future "which tables are missing here" sweep.

### 3.3 Environment note (local harness only)

The local sandbox exports a stale `DATABASE_URL=file:…custom.db` from the
pre-CBT SQLite era into every shell; both the root and project `.env` now
carry the harness PostgreSQL URL instead. Real environment variables always
beat `.env` files, so local commands that must reach PostgreSQL still
prefix the URL explicitly (`DATABASE_URL=… npx prisma migrate deploy`).
This is a sandbox artefact only — on Vercel the variable is the real
PostgreSQL connection string and the build consumes it directly.

## 4. Verification

| Gate | Result |
| --- | --- |
| Stale-DB reproduction (`scripts/repro` via probe) | P2021 reproduced, then `PROBE_OK` after `migrate deploy` |
| Destructive-change scan + `migrate diff` | zero drops, zero drift |
| `npm run build` with the new chain | migrate step: `No pending migrations to apply` (production: applies 9); `next build` ✓ 90 routes |
| Standalone server regression on migrated DB | `/api/exams/dashboard` 200 (candidate payload), `/api/cbt/ops/health` 200, `/api/questions` 200, `/api/exams` 200 (programme-grouped catalogue) |
| `npm run cbt:data:verify` | **ALL 77 CHECKS PASSED** |
| Production after deploy | `/api/exams/dashboard` 200 with programme-grouped cards; ops health 200; questions 200 |

## 5. Follow-ups

- The production question banks (`ugc-net-original`, `gate-cs-original`,
  `gate-da-original`, `gate-general-aptitude`) are **optional** for the
  candidate flow — the legacy pool already delivers — and can be promoted
  any time via the admin question-bank surface or by running
  `QUESTION-BANK-GUIDE.md` §4 steps 3–4 against the production
  `DATABASE_URL` from a trusted machine.
- `vercel.json` already cron-schedules `/api/cron/cbt-sweep` (03:00 UTC);
  with the queue table now present on production the sweeper becomes
  functional for the first time.
