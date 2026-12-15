# Prompt 23 — Performance Report (acceptance re-run)

Status: **PASS** — fresh load scenarios executed 2026-12-15 against the
rebuilt production standalone server (`.next/standalone/server.js`)
backed by the harness PostgreSQL on :5433; the Prompt 20 scale artifacts
(1 000 / 5 000 candidates) remain valid and are cited alongside.

## 1. Fresh scenarios (this acceptance run)

Runner: `bash scripts/qa/run-acceptance-suite.sh load` →
`scripts/loadtest/run-loadtest.ts` with `--candidates {100,500}
--steady-sec 45`. Candidate model is the Prompt 20 behaviour model: real
NextAuth credential logins, one attempt per candidate, steady state of
answer saves every 15 s, heartbeats every 15 s, paper re-reads every 60 s,
paced submit waves. Reports:
`docs/cbt/performance-reports/loadtest-100.json`,
`loadtest-500.json` (refreshed by this run), raw logs in
`docs/cbt/qa/evidence/loadtest-{100,500}.txt`.

| Operation | 100 candidates p50 / p95 / p99 (ms) | 500 candidates p50 / p95 / p99 (ms) |
| --- | --- | --- |
| Answer save (steady) | 11 / 21 / 56 | 11 / 30 / 77 |
| Question navigation (steady) | 8 / 13 / 23 | 7 / 22 / 47 |
| Heartbeat (steady) | 10 / 17 / 47 | 10 / 30 / 79 |
| Attempt start (burst) | 1 364 / 1 652 / 1 675 | 1 413 / 5 802 / 6 000 |
| Submit (paced wave) | 880 / 1 573 / 1 593 | 1 093 / 5 382 / 7 654 |

Steady throughput: 15.1 req/s @ 100 candidates, 75.6 req/s @ 500.
Zero missing sessions in both scenarios (`missingSessions: 0`) — every
candidate held a live, authenticated attempt.

## 2. Verdicts against the Prompt 20 targets

| Target | Budget | Verdict |
| --- | --- | --- |
| Navigation API p95 | < 300 ms | **Met** — 13 ms @ 100, 22 ms @ 500 (fresh); 16 ms @ 500 / 58 ms @ 1 000 (P20) |
| Answer-save API p95 | < 500 ms | **Met** — 21 ms @ 100, 30 ms @ 500 (fresh); 24 ms @ 500 / 104 ms @ 1 000 (P20) |
| Allocation bursts | sustained starts | Burst phases remain the load generator wall (5 000-start burst took 55.5 s in the P20 artifact — documented scale note; steady-state p95 stays within budget at every tested scale) |
| No lost acknowledged responses | every ack survives | **Met** — CAS save chain re-verified by `gate-resilience.txt` (67) and chaos scenario 4 (storm of aborted/duplicate saves) |
| DB pool discipline | bounded backends | `CBT_PG_CONNECTION_LIMIT=40` on the spawned server; `db-optimization-audit.json` (P20, still committed) — no unbounded scan or N+1 on CBT paths |

Latency percentiles are nearest-rank histograms measured client-side
(end-to-end honest numbers); server-side route metrics and `pg_stat_*`
snapshots are captured in the JSON reports.

## 3. Reliability under load (chaos, fresh run)

`chaos-reliability.txt` — 26/26 checks against the rebuilt standalone
server: application SIGKILL mid-exam (resumed attempt keeps acknowledged
answers, sequence and a clock that ticked through the downtime), postmaster
SIGSTOP freeze (clean client-visible failures, durable acks, recovery
after SIGCONT), full connection kill (pool re-establishes), aborted/duplicate
save storm (no phantom answers, no double acks), and six concurrent
submissions (exactly one final result, identical scores everywhere).

## 4. Notes

- The 100/500 JSON reports were **overwritten by this run's fresh
  measurements** (45 s steady instead of P20's 90 s); the previous
  artifacts remain retrievable from git history (Prompt 20 commit), and
  the 1 000 / 5 000 artifacts from P20 are untouched.
- Host facts during the run: 2 vCPU Xeon, 4 GB RAM, Linux 5.10,
  Node 24 — recorded in each JSON's `host` block.
- Load scenarios lift the per-IP abuse limits via `RATE_LIMIT_OVERRIDES`
  only on the spawned server; production limits stay intact (verified by
  the security gate §F).
