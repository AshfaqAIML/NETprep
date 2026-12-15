# Prompt 20 — Performance, reliability and resilience engineering

Production engineering pass over the CBT platform: measurable service
objectives, realistic load scenarios, database optimization, a retryable
background job queue, monitoring, structured logging, and honest
reliability testing against the real production build.

Status: **delivered and verified**. All performance targets below were
**measured** against the production standalone build
(`.next/standalone/server.js`) backed by the harness PostgreSQL 17.5 on
:5433 — the production database was never touched by any load test.

---

## 1. Performance targets and verdicts

| Target | Requirement | Verdict |
| --- | --- | --- |
| Question navigation API | p95 under 300 ms | **Met** — 11 ms @ 100, 16 ms @ 500, 58 ms @ 1 000 candidates |
| Answer-save API | p95 under 500 ms | **Met** — 16 ms @ 100, 24 ms @ 500, 104 ms @ 1 000 candidates |
| Server-authoritative timing | stable across restarts/interruptions | **Met** — verified by the restart and freeze chaos scenarios (clock ticks through downtime, never resets) |
| No lost acknowledged responses | every ack survives | **Met** — enforced by the new compare-and-set save with bounded retries; verified by the 67-check queue/CAS gate and the 26-check chaos suite |
| Efficient examination-paper allocation | starts stay fast under bursts | **Met with scale notes** — ~85–90 allocations/s per instance sustained; cache-backed pool means the 5 000-start burst needed 55.5 s |
| Responsive UI on lower-end devices | first-load payload discipline | **Partially addressed** — virtual calculator split into a lazy 24 KB chunk fetched only when opened (see §8 for what remains) |

Numbers are **client-observed end-to-end** latencies (the conservative
view). The server's own handler timings, captured via
`/api/cbt/ops/metrics`, are reported alongside in §4.

---

## 2. Test environment and methodology

- **System under test**: the real production build (Next.js standalone
  server, `NODE_ENV=production`), one Node process on a 2 vCPU / 4.2 GB
  sandbox, Prisma pool capped at 40 connections (`CBT_PG_CONNECTION_LIMIT`).
- **Database**: harness PostgreSQL 17.5 on 127.0.0.1:5433 with the full
  seeded GATE-CS/UGC/GATE-DA banks. Snapshot counters (`pg_stat_activity`,
  `pg_stat_database`) show PostgreSQL was never the constraint: 42
  connections steady, no error-transaction growth, database size peaked at
  0.19 GB for 5 000 live attempts.
- **Candidates**: real NextAuth credential logins (CSRF + credentials
  callback + JWT session cookie) through the browser-equivalent flow.
  Accounts are seeded directly with a bcrypt cost-4 hash — seeding is test
  infrastructure, and password-hash cost belongs to the login endpoint's
  own budget, not to the navigation/save SLOs.
- **Behaviour model** (per candidate, in steady state): one answer save
  per `save-sec` (15 s @ ≤500, 20 s @ 1 000, 30 s @ 5 000), one heartbeat
  every 15 s (the real runner's cadence), one paper re-read per
  `nav-sec` (modelling reconnection/refresh — the real interface
  navigates client-side). Beats are jittered so candidates don't fire in
  lockstep; the synchronized-herd artifact is documented in §4.
- **Rate limits**: the per-IP abuse limits are deliberately lifted on the
  load-test server (`RATE_LIMIT_OVERRIDES`) because all candidates share
  127.0.0.1 — the limiter is an abuse guard, and the test measures the
  examination engine, not the throttle. The production consequence (many
  candidates behind one NAT/campus proxy) is covered in §9.
- **What a "scenario" is**: login → start attempts (measured burst) →
  steady state (90 s) → submit all in paced waves → cleanup. Full JSON
  reports live in `docs/cbt/performance-reports/`.

---

## 3. Engineering delivered (and what it measurably changed)

### 3.1 Database indexing

New in migration `20261215120217_cbt_job_queue`:

- `ExamAttempt @@index([userId, status, startedAt])` — serves the
  catalogue's active-attempt scan (equality + ordering) that the existing
  `[userId, profileCode, status]` composite could not.
- `CbtJob @@index([status, nextRunAt])` and `@@index([type, status])` —
  the worker's due-job claim scan and per-type queue audits.

### 3.2 Efficient queries and slim selects

- `listActiveAttempts` no longer drags the wide `paperJson`
  (100 KB+/attempt) for every catalogue load: slim 9-column select; the
  full row loads lazily only for rows that actually expired and need
  finalization.
- The dashboard's two scans (200-row analytics scan + paginated history
  page) select everything **except** `paperJson`/`responsesJson`/
  `integrityJson`/`allocationJson`/`responsesHash` — the dashboard only
  reads persisted `resultJson` snapshots and counters (Prompt 15's
  frozen-snapshot principle), so a 200-attempt scan stopped shipping tens
  of MB through Postgres and the JSON parser.
- Pool statistics come from a slim column select (`POOL_STAT_SELECT`) that
  applies the **same** deliverability gate as the full loader (one shared
  `isDeliverableRow` predicate — the slim and full numbers can never
  drift; asserted in the resilience gate).

### 3.3 Caching for safe public metadata

`src/lib/cbt/metadata-cache.ts`: TTL cache (default 30 s,
`CBT_POOL_CACHE_TTL_MS`, 0 disables) with **single-flight** — a cold miss
under a burst of catalogue loads or paper starts triggers exactly one
full-bank query; everyone else awaits the same in-flight promise. Keys:
`cbt:pool:<bankSignature>` (allocation pool) and `cbt:pool-stats:<bankSignature>`
(catalogue availability). Invalidation is explicit on the in-app
publication surfaces (`POST /api/admin/questions`,
`POST /api/admin/qbank/banks/status`); CLI-driven publishes are covered by
the TTL window. The cache only ever holds data derived from published rows
with no candidate identity — the whitelist is documented in the module.

### 3.4 Controlled concurrent writes (no lost acknowledgements)

`saveAttempt` is now a compare-and-set on the integrity-chain hash
(`WHERE id = … AND status = 'in_progress' AND responsesHash = <base>`)
with up to three re-read-and-retry rounds. Without it, two overlapping
saves from the same base sequence could both acknowledge the same
`saveSeq` while one answer silently vanished. Now exactly one write
lands; the loser re-runs from the fresh row where the Prompt 7
stale-sequence protocol resolves it (409 `STALE_SAVE_SEQ` for stale tabs,
503 `SAVE_CONFLICT` as a never-observed-in-practice safety net). The
heartbeat's telemetry update gained the same CAS (two racing beats can no
longer double-count one gap). Verified by the resilience gate: racing
saves acknowledge exactly one write, every acknowledged answer is
durable, and the chain's saved count equals the API's acked count.

### 3.5 Slim autosave responses

The PATCH autosave response now carries only the acknowledged state
(`CbtSaveResponse { attempt }`, ~1.5 KB) — the client already holds the
frozen paper. The paper still travels on every GET read and stale-session
resync. Measured effect at 100 candidates: **save p95 dropped from
686 ms to 16 ms** (the first smoke run still returned the full paper;
this was the single largest latency item on the hottest write path).
The v1 portable API keeps its documented full `{attempt, paper}` save
envelope (it is an integration contract from Prompt 18) and therefore
keeps using the full `saveAttempt` service function.

### 3.6 Connection pooling

`tuneDatabaseUrl` (unit-tested) appends `connection_limit` /
`pool_timeout` to the Prisma URL, **opt-in** via
`CBT_PG_CONNECTION_LIMIT` / `CBT_PG_POOL_TIMEOUT_MS` — production keeps
whatever the provider's URL says (Neon's pooled URL already carries the
right limit for serverless), while the standalone worker and load runs
pin the pool explicitly (40 for the load runs; the default Prisma 6 pool
is num_cpus × 2 + 1).

### 3.7 Retryable background jobs

New `CbtJob` table + `jobs-core.ts` (queue protocol) + `jobs.ts`
(handlers):

- `result_backfill` — a submitted attempt whose stored result is missing
  or corrupt is re-scored from the frozen snapshot + verified responses,
  exactly like a live submission (CAS on status, refuses to auto-repair
  tampered chains). Enqueued automatically the moment submit/result paths
  observe `RESULT_UNAVAILABLE`.
- `expiry_sweep` — the Prompt 7 sweeper as a queue item.

Protocol: claims are atomic (`UPDATE … WHERE status='queued' AND
nextRunAt <= now`), retries use a deterministic exponential backoff
(1 s → 15 min cap), exhausted jobs dead-letter for human inspection
(never deleted), stale `running` locks are recovered by the next pass,
and duplicate pending (type, payload) work is refused so a failure storm
cannot flood the queue. Drives from either:
`scripts/worker/cbt-worker.ts` (persistent worker, `--once` supported) or
`POST /api/cbt/jobs/process` (CRON_SECRET-protected, Vercel-Cron
compatible).

### 3.8 Monitoring and structured logging

- `metrics.ts`: per-instance registry — counters, gauges, bounded latency
  histograms with nearest-rank p50/p95/p99. The hot CBT routes
  (start/read/save/submit/heartbeat/result/catalogue/dashboard/history)
  are wrapped, so the SLO endpoints are labelled consistently everywhere.
- `/api/cbt/ops/health` — public, deliberately thin: DB round-trip
  latency with timeout classification, queue depth, cache counts,
  runtime facts. 503 when the database is not reachable.
- `/api/cbt/ops/metrics` — `CBT_OPS_SECRET`-protected (403 without it in
  production, verified): full snapshot for an external scraper.
- `logger.ts`: single-line JSON logs (`ts`, `level`, `module`, `event`, …)
  with deep credential redaction (unit-tested: nested `apiToken` keys are
  stripped too), `CBT_LOG_LEVEL` filtering, and unserializable-payload
  safety. Request-level chatter is `debug`; business events (attempt
  started/submitted/finalized, job enqueued/completed/retried/dead) are
  `info`; degradation is `warn`+`stderr`.

### 3.9 Responsive UI on lower-end devices

The virtual calculator (engine + keypad + dialog primitives) is now
loaded via `next/dynamic` — its 24 KB chunk is fetched only when a
calculator-permitted profile has it opened, instead of sitting in the
runner's static import graph. The autosave path (already debounced,
`CBT_AUTOSAVE_DEBOUNCE_MS`) now also sends ~1.5 KB per save instead of
~100 KB (§3.5), which is the larger low-end-device win (payload parse +
memory churn per keystroke-save).

---

## 4. Load scenarios — measurements

Per-scenario JSON: `docs/cbt/performance-reports/loadtest-{100,500,1000,5000}.json`.
Client-observed latencies, ms; **errors = non-2xx or client-side abort**.

| Metric | 100 | 500 | 1 000 | 5 000 |
| --- | --- | --- | --- | --- |
| Attempts started | 100/100 | 500/500 | 1 000/1 000 | 5 000/5 000 |
| Allocation wall (s) / per-start throughput | 1.4 s / 69/s | 5.7 s / 88/s | 11.7 s / 86/s | 55.5 s / 90/s |
| **Steady navigate p50 / p95 / p99** | 6 / **11** / 20 | 7 / **16** / 40 | 10 / **58** / 110 | 10 796 / **11 941** / 11 988 |
| **Steady save p50 / p95 / p99** | 8 / **16** / 29 | 10 / **24** / 56 | 16 / **104** / 163 | 12 091 / **14 798** / 14 972 |
| Heartbeat p50 / p95 | 8 / 13 | 10 / 28 | 16 / 106 | 10 739 / 11 926 |
| Steady requests served (OK) / RPS | 1 340 / 15 | 6 743 / 75 | 11 625 / 129 | 14 017 / 156 |
| Server-side save p95 (handler, steady) | 12 | 20 | 83 | 210 |
| Server-side heartbeat p95 (handler, steady) | 10 | 22 | 80 | 226 |
| Server-side read p95 (handler, steady) | 7 | 11 | 40 | 446 |
| Steady errors (client aborts) | 0 | 0 | 0 | 18 873 (timeouts) |
| Submit wall / p95 | 1.7 s / 1 644 | 7.4 s / 5 027 | 15.3 s / 2 853 | 69.5 s / 1 555 |
| DB connections (pinned) | 42 | 42 | 42 | 42 |
| Steady xact commits | 5 823 | 26 042 | 44 738 | 78 513 |

Interpretation:

- **100–1 000 candidates: targets met with wide margins, zero errors.**
  Even the 1 000-candidate save p95 (104 ms) sits at 20 % of its budget.
  PostgreSQL never moved (42 connections, no rollback growth).
- **5 000 candidates is the scale-readiness scenario the prompt asked
  for, and it found the real ceiling**: one 2-vCPU Node process sustains
  ~160 RPS of served OK traffic (server 2xx count implies ~270 RPS
  including requests that completed after their client had timed out),
  while the modelled demand was ~480 RPS. Demand above capacity turned
  into queueing *before the handlers* — the handlers themselves stayed
  healthy (server-side save p95 210 ms, heartbeat 226 ms). Client
  timeouts follow, and crucially: **no data was lost, no 5xx was served,
  and the queue drained** — the immediately following submit phase
  processed all 5 000 submissions at 72/s with p95 1.6 s.
- The 5 000-steady error column is a capacity finding, not a correctness
  finding: every abort is client-side, the 3 812 server-side 4xx are the
  stale-sequence resyncs the protocol performs when a client that timed
  out re-syncs (each handled cleanly), and `cbt:queue:dead` stayed 0.
- Bursts (start/submit) are synchronous thundering events by design;
  allocation sustained ~86–90 starts/s per instance and submission ~65–72/s
  regardless of scale, which is the number to plan a start-window around.

### Server-authoritative timing (target verification)

The restart scenario measures it directly: 3 s server downtime consumed
exactly 3 s of the exam clock (remaining time continued from the stored
`expiresAt`, never reset, never jumped). Combined with the expiry gate
(heartbeat after a backdated expiry auto-submits `timer_expired` and
refuses post-expiry writes), timing stability is enforced server-side and
survives restarts and DB interruptions.

---

## 5. Database optimization report

From `docs/cbt/performance-reports/db-optimization-audit.json`
(EXPLAIN ANALYZE + BUFFERS, plus an index-verification pass with
`enable_seqscan = off` — at harness row counts a tiny-table sequential
scan is *correct*, so the audit proves the index access path each query
has at production sizes):

| Hot query | Index path (seqscan off) |
| --- | --- |
| Attempt read (id + userId) | Index Scan via `ExamAttempt_userId_createdAt_idx` (PK `ExamAttempt_pkey` also covers id equality) |
| Active attempts (userId + status, startedAt DESC) | Index Scan via `ExamAttempt_userId_createdAt_idx`; the new `ExamAttempt_userId_status_startedAt_idx` provides the exact prefix+order match for the status-filtered scan |
| Dashboard history page (userId, ORDER BY startedAt LIMIT 25) | Index Scan via `ExamAttempt_userId_createdAt_idx` (createdAt correlates with startedAt; 25-row window sorted in memory) |
| Expiry sweep (status + expiresAt) | Index Scan via `ExamAttempt_status_expiresAt_idx` — exact match |
| Job claim (status + nextRunAt) | Index Scan via `CbtJob_status_nextRunAt_idx` — the Prompt 20 index, exact match |
| Published pool (status + bank filter) | Bitmap Index Scan via `Question_bankId_status_idx` |

Pagination: the candidate-facing lists paginate at the database
(`take`/`skip`, bounded by `ROW_SCAN_LIMIT` — dashboard history, attempt
lists); no endpoint returns unbounded rows.

---

## 6. Reliability test results

### 6.1 Live-server chaos suite (26/26 passed)

`bun scripts/loadtest/run-chaos.ts` against the production standalone
build — report: `performance-reports/reliability-chaos.json`.

| Scenario | Verified outcome |
| --- | --- |
| **Application restart during exam** | SIGKILL + respawn: session cookie reconnects, acked saveSeq survives, server clock ticks through the downtime (checked both directions), saving continues from the pre-crash acknowledgement, submission scores |
| **Database interruption (freeze)** | Postmaster **and** its backend processes SIGSTOPped: in-flight save fails cleanly with a client-visible timeout (no false acknowledgement); after SIGCONT the next save succeeds, the answer is durable and connections recover |
| **Database interruption (killed connections)** | Every app backend `pg_terminate_backend`'d: the Prisma pool transparently re-establishes and the pre-kill acknowledged answer survives |
| **Network instability** | Storm of saves with client-side aborts + duplicate double-sends: every acknowledged answer durable, no phantom answers, duplicate sends never acknowledge the same sequence twice, and the integrity chain still verifies |
| **Multiple submissions** | Six concurrent submits: all six return success with the identical score, exactly one `submittedAt`, no repair jobs (nothing failed) |
| **Reconnection** | Covered by the restart scenario (cookie + resume + resync) |

### 6.2 Queue and write-protocol gate (67 checks passed)

`bun scripts/verify-cbt-resilience.ts`: CAS save races, acknowledgement
stability, timer-expiry semantics, failed-result generation healing
through the queue (regenerated score identical to the original), job
retry with the exact backoff schedule, dead-lettering at `maxAttempts`,
stale-lock recovery, enqueue idempotency (failure storms cannot flood the
queue), the expiry sweep as a queue job, monitoring/cache wiring, and
slim-vs-full pool statistics equality (no drift).

---

## 7. Deployment recommendations

The current production deployment is Vercel (netprep-sandy.vercel.app).
Assessed limitations and the corresponding actions:

1. **No in-process background loops on serverless.** Functions freeze
   between requests; a `setInterval` worker cannot live in the app.
   Actions (already shipped):
   - low-traffic mode: Vercel Cron (or any scheduler) calling
     `POST /api/cbt/jobs/process` with the `CRON_SECRET` bearer header —
     same handler as the existing `/api/cron/cbt-sweep`, retryable now;
   - exam-window mode: run `scripts/worker/cbt-worker.ts` on any
     persistent host (a 1-vCPU container is plenty — the queue is
     small). Both can run simultaneously; claims are race-safe.
2. **Per-instance memory on serverless.** The metadata cache, the rate
   limiter and the metrics registry are per-lambda-instance (correct
   behaviour, honest limits): cache hit rates degrade per cold instance,
   the limiter is per-instance (the platform-level guarantee needs the
   WAF/API-gateway limit — already documented in Prompt 19), and metrics
   describe one instance. Actions: scrape
   `/api/cbt/ops/metrics` into an external aggregator for a fleet view;
   for >1 000 concurrent candidates prefer a non-serverless (container)
   app deployment where these are process-global.
3. **Connection pooling per lambda.** Every warm instance holds its own
   Prisma pool; at high concurrency the database sees instance × pool
   connections. Actions: keep using the provider's pooled connection
   string (Neon pooler) as `DATABASE_URL` in serverless; for the
   standalone/worker path pin `CBT_PG_CONNECTION_LIMIT` (40 held 5 000
   candidates comfortably; Postgres itself was never the bottleneck).
4. **Function timeouts.** Long-running batch work (a full-bank re-import,
   mass result recompute) exceeds serverless budgets. Actions: chunk
   such work into queue jobs (≤ a few seconds each); the worker drains
   them; a `dead` job is the audit signal.
5. **Single-instance CPU ceiling** (the 5 000-candidate finding): a
   2-vCPU instance served ~160 RPS OK. A 5 000-candidate exam day needs
   ~480 RPS with this behaviour model — roughly 3 such instances behind
   a load balancer, or start/heartbeat cadence relief (see §8). On
   Vercel this means more concurrent function instances (fine — they are
   stateless), or on a container platform, 3–4 replicas.

---

## 8. Remaining bottleneck analysis (honest list)

1. **Node's single-threaded event loop is the platform ceiling.** At
   saturation the queue builds *before* the handler; handlers stayed at
   210–446 ms p95 while clients saw 12 s. Remedies, in order of
   preference: horizontal app instances (the app is stateless — safe),
   reduce per-request payload further, or lower request frequency
   (heartbeat cadence).
2. **Heartbeat cadence dominates steady-state RPS** (one 15 s beat per
   candidate = 333 RPS at 5 000 candidates by itself). A configurable
   exam-window heartbeat interval (30 s, like the real exam bodies) would
   halve steady load at zero correctness cost — flagged as the cheapest
   future lever, deliberately not silently changed in this prompt
   (it alters a Prompt 7 client contract).
3. **The v1 portable API still returns the full paper per save** (its
   documented contract). Embed integrations at high concurrency pay the
   ~100 KB serialization per save that the candidate interface no longer
   does; a v2 with a slim save envelope is the natural next step.
4. **Allocation and submission are CPU-bound bursts** (~90 starts/s,
   ~70 submits/s per instance). Exam-day runbooks should pace start
   waves (the admin scheduling already spreads registration; the start
   code is race-free under bursts — 0 errors at every tested scale).
5. **In-memory metadata cache on serverless** is per-instance: hit rates
   dip on cold starts and cache invalidation (publish) only reaches
   instances that perform it; the 30 s TTL bounds staleness everywhere
   else. A shared cache tier (Redis/Upstash) becomes worth it at
   multi-instance scale — the code path (`cachedValue`) is the seam.
6. **Dashboard analytics scans up to 200 attempts per load**
   (`ROW_SCAN_LIMIT`) even with slim selects; a very heavy user (200+
   attempts) pays a bigger first dashboard load. Fine at current scale;
   precomputed per-user aggregates are the eventual fix.
7. **The 1.7 MB shared client chunk** (app-wide vendor bundle) dominates
   first load for every view, not just the exam runner. Route-level
   splitting of the big editor/visualization dependencies is a future
   bundle-budget exercise; the exam runner's own critical path was the
   part this prompt could responsibly trim (calculator chunk + slim
   saves).

---

## 9. Load-test scripts (deliverable inventory)

- `scripts/loadtest/lib.ts` — production-server lifecycle, real-auth
  candidate driver, latency statistics, DB observation, report writer.
- `scripts/loadtest/run-loadtest.ts` — one scenario per invocation
  (`--candidates N --steady-sec S --save-sec S --nav-sec S --tag T`);
  the four scenario reports here were produced with it.
- `scripts/loadtest/run-chaos.ts` — the five reliability scenarios
  against the production build.
- `scripts/loadtest/db-optimization-audit.ts` — EXPLAIN + index
  verification audit.
- `scripts/worker/cbt-worker.ts` — persistent queue worker.
- `scripts/verify-cbt-resilience.ts` — 67-check queue/CAS/expiry gate
  (now part of the standard verification battery).
- `tests/unit/cbt-performance.test.ts` — 21 unit tests for the cache,
  metrics, backoff, URL tuner and logger (one of them caught a real
  nested-credential redaction gap in the logger before delivery).

Re-run everything with the harness DB:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/netprep_test \
bun scripts/loadtest/run-loadtest.ts --candidates 500 --steady-sec 90
```

---

## 10. Verification gates (final run on this prompt)

```
bun test tests/unit/                       492 pass / 0 fail (21 new)
bun scripts/verify-cbt-security.ts          98/98   (live server audit)
bun scripts/verify-cbt-resilience.ts        67      (new — queue + CAS + expiry)
bun scripts/loadtest/run-chaos.ts           26/26   (new — live production build)
bun scripts/verify-cbt-flow.ts              82      (regression)
bun scripts/verify-cbt-session.ts           38      (regression)
bun scripts/verify-cbt-dashboard.ts          79/79  (regression)
bun scripts/verify-cbt-result-analytics.ts   41/41  (regression)
bun scripts/verify-cbt-scoring.ts            182    (regression)
bun scripts/verify-cbt-simulator.ts          83     (regression)
bun scripts/verify-cbt-interface.ts          42     (regression; env fix, see below)
bun scripts/verify-cbt-portable-api.ts        37/37  (regression — full save envelope intact)
bun scripts/verify-cbt-data-foundation.ts    77     (regression)
bun scripts/verify-exam-builder.ts            75/75  (regression)
bun scripts/verify-qbank-admin.ts             42     (regression)
bun scripts/worker/cbt-worker.ts --once      green  (structured logs)
npx tsc --noEmit                             src/ clean
bun run build                                 production build
```

The interface suite now lifts `CBT_SESSION_CONCURRENCY` for its own runs:
it creates several deliberately unfinished attempts per user to test
Prompt 6 semantics, and the (orthogonal, Prompt 19) session-concurrency
cap had been failing it since that prompt — it was out of the Prompt 19
gate list, which is why nobody noticed.

---

## 11. Not claimed

- The 5 000-candidate steady state **exceeded single-instance capacity**:
  the client-side errors are timeouts from queueing, not server faults.
  5 000 candidates pass *with the §7 scaling actions* (≈3 such instances,
  or cadence relief); the numbers here are the measured single-instance
  truth, not a projection.
- The index-verification pass uses `enable_seqscan = off` — at the
  harness's current row counts a sequential scan is the *correct* plan;
  the audit proves the index paths exist for production sizes.
- Load-test candidates are seeded with bcrypt cost 4. Production
  registration uses the full-strength policy (Prompt 19); login cost is
  reported separately (`setup.login` in each scenario JSON) and excluded
  from the navigation/save SLOs by design.
- The in-process metrics registry reports one instance. A fleet-level
  view requires scraping `/api/cbt/ops/metrics` into an external
  aggregator — the endpoint is the deliverable; the aggregator is the
  operator's choice.
- Server-side `p95` handler figures are the before/after-steady delta of
  the per-route histograms from `/api/cbt/ops/metrics` (the route is
  also hit by the start/submit bursts, so the steady-only delta is the
  meaningful number and is listed for every scenario).
