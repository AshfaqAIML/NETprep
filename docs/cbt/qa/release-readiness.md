# Prompt 23 — Release Readiness Report

Verdict: **RELEASE-READY (GO)** — every gate re-executed 2026-12-15
with preserved evidence; all critical and high-severity defects found in
this pass are fixed and re-verified; no open defect blocks release.

## 1. Acceptance gate matrix (all executed this pass)

| Gate | Scope | Result | Evidence |
| --- | --- | --- | --- |
| tsc (src/ + tests/ scope) | type safety of shipping code | PASS | `tsc.txt` (full-repo output preserved) |
| eslint | repo lint | PASS (0 problems) | `eslint.txt` |
| Unit tests | 26 files, pure logic | **520 pass / 0 fail** (2 216 assertions) | `unit-tests.txt` |
| gate-exam-profiles | UGC/GATE profile shapes + registry | PASS (131 checks) | `gate-exam-profiles.txt` |
| gate-data-foundation | CBT data model | PASS (77 checks) | `gate-data-foundation.txt` |
| gate-cbt-content | bank allocation integrity | PASS (128 checks) | `gate-cbt-content.txt` |
| gate-cbt-flow | attempt lifecycle | PASS (82 checks) | `gate-cbt-flow.txt` |
| gate-cbt-interface | runner interface rules | PASS (42 checks) | `gate-cbt-interface.txt` |
| gate-cbt-session | session/save lifecycle | PASS (38 checks) | `gate-cbt-session.txt` |
| gate-cbt-scoring | marking + evaluation | PASS (182 checks) | `gate-cbt-scoring.txt` |
| gate-ugc-bank | UGC NET bank | PASS (162 checks) | `gate-ugc-bank.txt` |
| gate-gate-cs-bank | GATE CS bank | PASS (185 checks) | `gate-gate-cs-bank.txt` |
| gate-gate-da-bank | GATE DA bank | PASS (213 checks) | `gate-gate-da-bank.txt` |
| gate-qbank-admin | bank administration | PASS (42 checks) | `gate-qbank-admin.txt` |
| gate-expansion | generation pipeline | PASS (48/48) | `gate-expansion.txt` |
| gate-exam-builder | managed exam authoring | PASS (75/75) | `gate-exam-builder.txt` |
| gate-cbt-dashboard | candidate dashboard/history | PASS (79/79) | `gate-cbt-dashboard.txt` |
| gate-result-analytics | result analytics | PASS (41/41) | `gate-result-analytics.txt` |
| gate-cbt-simulator | CBT simulator | PASS (83 checks) | `gate-cbt-simulator.txt` |
| gate-portable-api | portable package / v1 API | PASS (37 checks) | `gate-portable-api.txt` |
| gate-resilience | jobs, CAS, backfill | PASS (67 checks) | `gate-resilience.txt` |
| gate-security | security surface | PASS (98/98) | `gate-security.txt` |
| gate-admin-dashboard | admin ops surface | PASS (57 checks) | `gate-admin-dashboard.txt` |
| gate-accessibility | inclusive CBT | PASS (55 checks) | `gate-accessibility.txt` |
| migration-test | fresh-DB `prisma migrate deploy` | PASS (9 migrations, 51 tables, all finished) | `migration-test.txt` |
| production-build | prisma generate + next build | PASS | `production-build.txt` |
| loadtest-100 / loadtest-500 | fresh load scenarios | PASS (steady p95 ≤ 30 ms both) | `loadtest-*.txt`, `performance-reports/loadtest-*.json` |
| chaos-reliability | restart/freeze/kill/storm/duplicate | PASS (26/26) | `chaos-reliability.txt` |
| Browser E2E | full candidate journey ×2 + reload fix re-verify | PASS (17 screenshots) | `e2e-01…17*.png` |

## 2. Defect ledger (all closed in this pass)

| ID | Severity | Summary | Status |
| --- | --- | --- | --- |
| Q-23-1 | Critical (env) | `AUTH_SECRET` missing locally → auth surface 503 / demo mode | FIXED (env pinned, `.env.example` documents `AUTH_SECRET` + `AUTH_TRUST_HOST` for proxied local runs) |
| Q-23-2 | Critical (env) | Stale shell `DATABASE_URL=file:...` shadowed `.env` (env precedence) → DB routes failed with `{"error":"Failed"}` | FIXED for the session; runbook rule documented (§4) — **note: the sandbox shell re-injects this variable between invocations, so every local server/gate spawn pins `DATABASE_URL` explicitly** (the acceptance orchestrator and all spawns do) |
| Q-23-3 | High (product) | Mid-exam page refresh demoted the runner to a read-only mirror for up to ~90 s (tab identity did not survive reload; designed `own-lease` rejoin path unreachable) | FIXED — `persistentTabId()` stores the per-attempt tab id in `sessionStorage`; verified live twice (instant re-own, no banner); 5 new unit tests |
| Q-23-4 | Medium (harness) | Integrity HMAC key desync between gate driver and spawned server once `.env` gained `AUTH_SECRET` (admin gate HTTP recalc + chaos integrity check failed) | FIXED — `CBT_INTEGRITY_SECRET` pinned by drivers and forwarded by `startStandaloneServer`; re-verified 57/57 and 26/26 |
| Q-23-5 | Low (UI copy) | "1 question have no saved answer" grammar | FIXED + live-verified in `e2e-14` |
| Q-23-6 | Low (tests) | lint violations (3 `require()` imports, 1 stale eslint-disable) | FIXED — `npm run lint` green |

## 3. Known residuals (accepted, non-blocking)

1. **Bun-specific scripts type noise**: `tsc --noEmit` over the full repo
   reports pre-existing errors in `scripts/` (bun globals like
   `import.meta.dir`, `Bun`) and `examples/websocket` (optional deps).
   The shipping code scope (`src/` + `tests/`) is clean. Follow-up
   (low): add a `tsconfig.scripts.json` with bun types for those paths.
2. **Start/submit burst latency**: 500-candidate start bursts reach
   p95 ≈ 5.8 s (load-generator wall; documented in the P20 report and
   reproduced at small scale in this run). Steady-state p95 stays within
   budget at every tested scale. No action required for release.
3. **`docs/cbt/performance-reports/loadtest-{100,500}.json`** were
   refreshed by this run (45 s steady); P20's 90 s versions remain in
   git history, and the 1 000/5 000 artifacts are untouched.
4. **Manual screen-reader pass** on physical devices (carried over from
   Prompt 22) — recommended before public launch, not blocking internal
   release.

## 4. Deployment runbook additions (from QA findings)

- Export a strong `AUTH_SECRET` on every deployment (Vercel: env var).
- `.env` **never** overrides existing process env: when a shell exports
  `DATABASE_URL` (CI containers, sandboxes), that value wins silently.
  Always pin the real URL explicitly for server spawns.
- Set `AUTH_TRUST_HOST=true` when running behind a proxy/gateway that
  rewrites the `Host` header (local previews, self-hosted reverse
  proxies); Vercel deployments are auto-trusted.
- `CBT_INTEGRITY_SECRET` is optional in production (single process:
  falls back to `AUTH_SECRET`); it MUST be shared between any driver
  process and a separately spawned server in test setups — the QA
  harness pins and forwards it (see `scripts/loadtest/lib.ts`).
- Release database step remains `prisma migrate deploy` — verified from
  zero in this pass (all 9 migrations apply cleanly on an empty
  database).

## 5. Repeatability

```bash
bash scripts/qa/run-acceptance-suite.sh all          # full chain, non-zero exit on any failure
bash scripts/qa/run-acceptance-suite.sh <phase>       # static | gates-a | gates-b | migration | build | load | chaos
bun scripts/qa/seed-e2e.ts                            # fixture accounts + demo exam for manual replay
node scripts/qa/migration-fresh-db.cjs                # fresh-DB migration proof (standalone)
```

Evidence by default lands in `docs/cbt/qa/evidence/` (this release's
artifacts are committed alongside this report).
