# PRODUCTION-DEPLOYMENT — CS Prep Unified CBT System

Operational guide for running CS Prep with the unified CBT system in
production. Audience: the engineer who takes the repository to a live
deployment and keeps it healthy.

Companion documents: `STANDALONE-DEPLOYMENT.md` (CBT inside a foreign
host), `NETPREP-INTEGRATION.md` (how CBT is wired into the website),
`API-REFERENCE.md`, `ADMIN-GUIDE.md`, `CANDIDATE-GUIDE.md`,
`QUESTION-BANK-GUIDE.md`.

---

## 1. Architecture at a glance

| Layer | Choice | Notes |
| --- | --- | --- |
| Application | Next.js 16 (App Router), React 19 | One process serves pages and APIs on the same origin |
| Data | PostgreSQL 14+ via Prisma 6 | 52 tables; 9 migrations; SQLite is dev-only, never production |
| Auth | NextAuth v4 credentials provider | Session cookies; staff roles `admin` / `exam_admin` / `super_admin` / `reviewer` |
| Background work | In-database job queue (`CbtJob`) + sweepers | No persistent worker required (Vercel-safe) |
| Cron | `vercel.json` → `/api/cron/cbt-sweep`, daily 03:00 UTC | Finalizes expired attempts idempotently |
| Build output | `.next/standalone` self-contained server | Also the artifact for standalone/docker deployment |

The examination engine is **server-authoritative**: timing, responses,
integrity chains and scoring live in PostgreSQL. The browser is a
rendering surface; a refresh, a killed tab or a second device resumes the
same attempt.

## 2. Requirements

- Node.js 20+ (or Bun 1.3+) for tooling.
- A managed PostgreSQL instance: **Neon**, **Vercel Postgres**, **Supabase**
  or self-hosted PostgreSQL 14+. Direct TCP access is needed for
  `prisma migrate` from a trusted machine.
- A Vercel project (or any Node host — see `STANDALONE-DEPLOYMENT.md`
  for non-Vercel operation).

## 3. Database provisioning and migrations

1. Create the database and a dedicated role; grant only what the app
   needs (`CONNECT`, `USAGE`, `CREATE` on the public schema for
   migrations, then `SELECT/INSERT/UPDATE/DELETE` on tables).
2. Apply migrations **as a deploy step**, never lazily at boot.

   **This is now automatic:** `npm run build` runs
   `(prisma migrate deploy || prisma db push --skip-generate || warn)`
   between `prisma generate` and `next build`, so every deployment to
   Vercel syncs the schema with the code it ships (see
   `39-live-schema-heal.md` for the incident that made this mandatory —
   the 2026-12-16 "Dashboard unavailable" outage was a database last
   migrated in August serving December code). The fallback chain makes
   the step tolerant: drifted bookkeeping falls back to an additive
   `db push` realign, and an unreachable database defers the sync with a
   build-log warning instead of taking the site down.

   For a manual promotion outside the build (or a one-off from a trusted
   machine):

   ```bash
   DATABASE_URL="postgresql://user:pass@host/db" \
     npx prisma migrate deploy
   ```

   The 10 migrations (`0_init` → `20261216044413_adaptive_practice_engine`)
   are forward-only; `migrate deploy` never prompts.
3. Verify:

   ```bash
   npx prisma migrate status   # expect: "Database schema is up to date"
   ```

4. Seed the content layer (question banks and exam profiles) from the
   repository scripts — see `QUESTION-BANK-GUIDE.md` for the pipeline
   and `ADMIN-GUIDE.md` for the day-to-day surface.

## 4. Environment configuration

Full template with inline explanations: `.env.example`. Production
essentials:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | **yes** | PostgreSQL connection string. The health probe and every CBT write use it. |
| `AUTH_SECRET` | **yes** | Signs session cookies. Generate: `openssl rand -base64 32`. Without it the auth surface degrades to demo mode with 503s. |
| `AUTH_TRUST_HOST` | behind a proxy | Set `true` when a gateway rewrites the `Host` header so NextAuth accepts the forwarded host. Vercel is trusted automatically. |
| `CBT_INTEGRITY_SECRET` | recommended | Dedicated HMAC key for response integrity chains. Falls back to `AUTH_SECRET`. Any harness spawning a second server must pin the same value on both. |
| `AUDIT_IP_SALT` | recommended | Salt for HMAC-digested IPs in `SecurityAuditLog`. Raw IPs are never persisted; unique per deployment. |
| `NEXT_PUBLIC_APP_URL` | recommended | Canonical public URL (SEO, sitemap, share links). |
| `ADMIN_EMAILS` | optional | Comma-separated staff allowlist applied at registration/sign-in. |
| `RATE_LIMIT_ENABLED` | recommended | In-memory rate limiter for auth, CBT writes and admin mutations. Keep `true` in production. |
| `CBT_SESSION_CONCURRENCY` | optional | Max simultaneous live sessions per candidate (default 3). |

Optional integrations (Google/GitHub OAuth, S3 storage, SMTP/Resend
email, PostHog analytics, APK distribution) are documented inline in
`.env.example` and default to off.

Secret-handling rules:

- Never ship any secret to the browser; every variable consumed by
  client code is prefixed `NEXT_PUBLIC_` and none of those are secrets.
- In Vercel, set variables with **Production** scope only; keep
  Preview on the harness database.
- Rotate `AUTH_SECRET` / `CBT_INTEGRITY_SECRET` only with a coordinated
  plan: rotating `AUTH_SECRET` invalidates sessions; rotating
  `CBT_INTEGRITY_SECRET` invalidates stored integrity assertions used
  by the audit/recalculation gates. Rotate both during a maintenance
  window and re-verify with `/api/health` plus one full browser journey.

## 5. Secrets management

- Generate distinct values per environment:
  `openssl rand -base64 32`.
- Store the source of truth in the platform vault (Vercel Environment
  Variables, AWS SSM, Vault…). The repository only ever receives
  `.env.example`.
- `CBT_IDENTITY_SECRETS` (integration API) is a JSON map
  `issuer -> secret` with secrets of at least 16 characters. Issue one
  issuer per integrating website; revoke by removing the entry.
- The demo minting endpoint is hard-gated behind `CBT_DEMO_ASSERTIONS`
  and returns 404 unless explicitly enabled. Production leaves it off.

## 6. Background work on Vercel

Ordinary Vercel functions do not run persistent workers. The system is
designed for that constraint:

- **Expiry sweeps** — `vercel.json` registers a daily cron
  (`0 3 * * *`) calling `/api/cron/cbt-sweep`. The sweeper finalizes
  every expired `in_progress` attempt idempotently: it scores, persists
  the result snapshot and writes audit events. Candidates are never
  dependent on it interactively — expiry is also enforced on every
  heartbeat/save/submit.
- **Job queue** — long actions (bank imports, exports) enqueue rows in
  `CbtJob` with retry/attempt caps, drained by the same sweep or, on
  non-Vercel hosts, by the long-running worker:

  ```bash
  npm run cbt:worker      # optional, non-Vercel only
  ```

- **Autosave and heartbeats** are plain request-scoped writes; no
  sockets or long-running connections are required.

## 7. Health checks

`GET /api/health` is unauthenticated and returns a provider-neutral
status document:

```json
{
  "status": "ok | degraded | down",
  "timestamp": "ISO-8601",
  "service": "netprep-hub",
  "version": "1.0.0",
  "checks": {
    "database": { "status": "ok", "latencyMs": 12 },
    "storage":  { "status": "ok", "provider": "local" },
    "email":    { "status": "ok", "provider": "none" },
    "ai":       { "status": "ok", "provider": "none" }
  }
}
```

Wire an uptime monitor (Vercel's built-in cron monitor, UptimeRobot,
Better Stack…) to hit this URL every 1-5 minutes and alert on anything
other than `"status": "ok"`.

## 8. Monitoring and error logging

- **Structured logs** — the server emits single-line JSON events
  (`level`, `module`, `event`, ids) for the examination lifecycle
  (`attempt.finalized`, `attempt.submitted`, …). In Vercel, feed them to
  a log drain (Datadog, Axiom, Logtail) and alert on
  `level=error`.
- **Route metrics** — `GET /api/cbt/ops/metrics` exposes per-route
  latency/counts for the CBT surface (staff-gated). The Prompt 20 load
  and chaos reports document the SLO baselines (navigation, save,
  submit) and the observed production behaviour.
- **Audit trail** — governance actions (result flags, recalculations,
  question disabling, staff exports) append immutable rows to
  `ExamAuditEvent` / `SecurityAuditLog` with actor and HMAC-digested
  IP. Review them via the admin dashboard's audit feed — see
  `ADMIN-GUIDE.md`.

## 9. Backup strategy

All examination state lives in PostgreSQL; the database is the backup
unit.

| Host | Method |
| --- | --- |
| Neon / Supabase / VDS | Managed PITR; retain ≥ 7 days, ≥ 35 days for the exam season |
| Self-hosted | Nightly `pg_dump -Fc netprep` (or `pg_basebackup` for PITR); ship off-site; retain 35 days minimum |

Additionally take a **pre-deploy snapshot** before every schema change
and keep the `ExamProfileRecord` + `Question` tables covered — they hold
the frozen history beneath results (`resultJson` snapshots make results
self-contained, but bank/profile rows are their provenance).

If `STORAGE_PROVIDER=s3` (book covers, uploads), version the bucket and
enable lifecycle rules; the CBT engine itself stores nothing in object
storage.

## 10. Restore procedure

1. Provision (or point to) a clean database with the same major
   PostgreSQL version.
2. Restore the dump / roll PITR to the target timestamp:
   `pg_restore -d netprep --clean --if-exists netprep.dump`.
3. Apply any migrations newer than the dump:
   `npx prisma migrate deploy && npx prisma migrate status`.
4. Start (or redeploy) the application and verify:
   - `GET /api/health` → `"status": "ok"` with the database check green.
   - One browser journey: sign in → catalogue → start → answer →
     submit → result → dashboard history (the Prompt 23 QA fixture
     `MX-QA-ACCEPTANCE-MOCK-CBT-FULL-KD9N` exists for exactly this —
     see `scripts/qa/seed-e2e.ts`).
   - Candidate-visible data intact: `ExamAttempt` rows and their
     `resultJson` snapshots survived (results are frozen at submit; bank
     rows are only provenance).
5. Record the restore in the incident log; the audit tables are
   append-only and survive restores by design.

## 11. Go-live checklist

- [ ] Production `DATABASE_URL` set; connection verified from the
      deploy machine
- [ ] `AUTH_SECRET`, `CBT_INTEGRITY_SECRET`, `AUDIT_IP_SALT` set to
      fresh random values (Production scope only)
- [ ] `AUTH_TRUST_HOST=true` if behind a rewriting proxy
- [ ] `npx prisma migrate deploy` ran; `migrate status` up to date
- [ ] Question banks imported, validated and published; banks assigned
      to profiles (`QUESTION-BANK-GUIDE.md`)
- [ ] Exam profiles synced (`npm run cbt:sync-profiles`) and the
      catalogue lists every track (UGC NET, GATE CS, GATE DA)
- [ ] `vercel.json` cron registered; `/api/cron/cbt-sweep` returns a
      success document
- [ ] Uptime monitor on `/api/health`; log drain configured
- [ ] Backups scheduled and a **restore rehearsal completed once**
- [ ] Staff accounts provisioned (roles per `ADMIN-GUIDE.md`);
      `ADMIN_EMAILS` allowlist reviewed
- [ ] Rate limits enabled (`RATE_LIMIT_ENABLED=true`)
- [ ] Full acceptance evidence green on the release candidate:
      production build, migration gate, and
      `npm run exam:verify:production` (92 checks) against the staging
      database; then one manual end-to-end journey on production itself
      before announcing

> The automated acceptance suite deliberately runs against the staging
> harness database, not your production data. "Production ready" is
> claimed only after the production deployment itself passes the manual
> journey and health gates above — this is the rule the spec sets and it
> is honoured here.

## 12. Scaling notes

The Prompt 20 performance work documents measured behaviour under load:
connection-pool tuning (`src/lib/db.ts` applies Prisma pool parameters),
per-route latency budgets, and a chaos suite for mid-exam failure modes.
Operational takeaways:

- Keep `CBT_SESSION_CONCURRENCY` at 3 unless you have evidence to raise
  it; it bounds simultaneous live sessions per candidate.
- The in-memory rate limiter is per-instance; on serverless platforms a
  campus NAT sharing one IP can trip `auth.login` — tune with
  `RATE_LIMIT_OVERRIDES` before exam-day events.
- Autosave volume scales with candidates × question jumps; the save
  path is idempotent and conflict-retrying (sequence numbers), so a
  degraded network degrades gracefully instead of corrupting answers.
