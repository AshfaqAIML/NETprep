# Prompt 23 — Comprehensive testing and acceptance

Full system-level QA and acceptance pass over everything shipped in
Prompts 1–22: functional flows, examination-specific validation for all
three target profiles, the ten technical test categories, the ten
critical edge cases, and the release decision.

Status: **delivered and verified — RELEASE-READY (GO)**. Every test below
was **executed** on 2026-12-15 against the harness PostgreSQL 17.5 on
:5433 and its evidence **preserved** under `docs/cbt/qa/evidence/`
(29 gate/run logs, 2 fresh load reports, 17 browser screenshots). The
six acceptance documents live in `docs/cbt/qa/`:

| Document | Verdict |
| --- | --- |
| `qa/functional-test-report.md` | PASS — 17-item functional matrix, 3 profile validations, 10 edge cases, defect ledger |
| `qa/scoring-verification.md` | PASS — 182-check marking gate + hand-recomputed browser scores |
| `qa/security-audit.md` | PASS — 98/98 security gate + env hardening findings |
| `qa/performance-report.md` | PASS — fresh 100/500-candidate scenarios; steady p95 ≤ 30 ms |
| `qa/responsive-audit.md` | PASS — no overflow at 375/768/1280 on 7 screens |
| `qa/release-readiness.md` | GO — full gate matrix, closed defect ledger, runbook additions |

## 1. What the pass added to the codebase

**New QA assets (rerunnable acceptance suite):**

- `scripts/qa/run-acceptance-suite.sh` — orchestrator over every gate
  with phase selection (`static | gates-a | gates-b | migration | build |
  load | chaos | all`), evidence capture into `docs/cbt/qa/evidence/`
  and a non-zero exit on any failure.
- `scripts/qa/migration-fresh-db.cjs` — data-migration proof: creates a
  scratch database, runs the production `prisma migrate deploy` path
  (9/9 migrations applied from zero, all rows finished, all 51 tables
  present), then drops it. The harness server is never restarted.
- `scripts/qa/seed-e2e.ts` — idempotent browser fixture: QA admin +
  candidate accounts and the published managed examination
  `MX-QA-ACCEPTANCE-MOCK-CBT-FULL-KD9N` (8 questions across MCQ/MSQ/NAT
  with GATE-CS-2027 marking). The accounts stay seeded so the journey is
  manually replayable (`qa.candidate@netprep.test` / `Qa#Mock2026`).
- **Browser E2E** (real Chromium against the real UI): sign-in →
  instructions → 8-question attempt answering MCQ + MSQ + NAT, review
  marking, palette navigation, section switching, submit confirmation →
  result → dashboard history/trends — executed twice, plus a live
  mid-exam reload test. 17 screenshots of evidence.

**Product defects found and fixed:**

| ID | Severity | Finding | Fix |
| --- | --- | --- | --- |
| Q-23-3 | High | A page refresh mid-exam demoted the runner to a **view-only mirror for up to ~90 s**: the reloaded tab drew a fresh random tab id, so the session guard's designed same-tab (`own-lease`) rejoin path was unreachable — inputs stayed disabled while the clock ran | `persistentTabId()` (`src/lib/cbt/session-sync.ts`) persists the per-attempt tab identity in `sessionStorage` (survives reloads, invisible to other tabs); `multi-tab-guard.tsx` resolves it at mount. Re-verified live twice: post-fix reloads re-own instantly; a genuine second tab still mirrors. 5 new unit tests pin the protocol |
| Q-23-4 | Medium | Integrity HMAC key desync in the QA harness: gates signed chains with the ambient `AUTH_SECRET` while spawned servers verified with the hardcoded load-test secret — broke the admin gate's audited HTTP recalculation and the chaos integrity check the moment `.env` legitimately gained an `AUTH_SECRET` | Drivers pin the dedicated `CBT_INTEGRITY_SECRET`; `startStandaloneServer` forwards it. Production (single process) unaffected |
| Q-23-5 | Low | Submit dialog grammar: "1 question have no saved answer" | Fixed; live-verified in `e2e-14` |
| Q-23-6 | Low | 3 `require()` lint violations + 1 stale eslint-disable | `npm run lint` green |
| Q-23-1/Q-23-2 | Critical (environment) | Preview login 503 (no `AUTH_SECRET`) and stale shell `DATABASE_URL=file:...` silently shadowing `.env` | Environment pinned; `.env.example` documents `AUTH_TRUST_HOST`; runbook rules in `qa/release-readiness.md` §4 |

## 2. Executed gate totals

520 unit tests (2 216 assertions) · 21 verification gates — profiles 131,
data foundation 77, content 128, flow 82, interface 42, session 38,
scoring 182, UGC bank 162, GATE-CS bank 185, GATE-DA bank 213, qbank
admin 42, expansion 48, exam builder 75, dashboard 79, result analytics
41, simulator 83, portable API 37, resilience 67, security 98, admin
dashboard 57, accessibility 55 — all PASS · migration 9/9 · production
build PASS · fresh load scenarios 100 + 500 candidates (steady p95:
save 21/30 ms, navigation 13/22 ms, heartbeat 17/30 ms) · chaos 26/26 ·
browser journey PASS · zero console errors during the candidate flow.

## 3. Examination-specific validation

- **UGC NET** — 150 questions / 300 marks / 180 minutes verified
  (`gate-exam-profiles`, `gate-cbt-scoring`, `gate-ugc-bank`, home-page
  profile card rendered in `e2e-01`).
- **GATE CS** — 65 / 100 / 180 with the official section allocation and
  −1/3 / −2/3 negative rules verified (`gate-cbt-scoring` 182 checks,
  `gate-gate-cs-bank` 185).
- **GATE DA** — 65 / 100 / 180, all-correct runs carry no penalty
  (`gate-gate-da-bank` 213, `gate-cbt-content`).

The E2E fixture paper scored 2.67/16 and 6.67/16 across two attempts —
numbers that reconcile by hand against the GATE rules and the dashboard
tiles (16.7 % / 41.7 %, accuracy 28.6 % / 57 %).

## 4. Edge cases proven (with preserved evidence)

Refresh while answering (browser, twice) · disconnect during saving
(chaos scenario 4) · expired deadline (flow + resilience §3) · multiple
browser tabs (session guard + browser-observed mirror demotion) ·
simultaneous requests (resilience §1) · duplicate submission (security §H
+ chaos scenario 5) · missing/corrupt questions (content gate, frozen
papers) · question changes after publication (dashboard gate + builder
snapshot freeze) · database interruption (chaos scenarios 2–3: postmaster
freeze + full connection kill; the shared harness instance is never
restarted) · result generation failure (resilience §4–§7: refuse →
backfill job → identical regenerated result, retry/dead-letter paths).

## 5. Residuals

Documented in `qa/release-readiness.md` §3: Bun-specific script type
noise (out of the shipping scope), start/submit burst latency at
load-generator scale (steady state within budget), loadtest-100/500 JSON
artifacts refreshed by this run (P20 originals in git history), and the
carried-over recommendation for a manual screen-reader pass on target
devices before public launch.
