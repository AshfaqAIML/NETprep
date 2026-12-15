# Prompt 23 — Functional Test Report (CBT full system)

Status: **PASS** — every functional area exercised end to end on
2026-12-15 against the harness PostgreSQL 17.5 on :5433. All evidence is
preserved under `docs/cbt/qa/evidence/` (gate logs, load reports, and the
16-screenshot browser journey `e2e-01…16*.png`).

The browser pass drove the **real UI** (Chromium, via the dev server on
:3000) with the fixture account `qa.candidate@netprep.test` and the
published managed examination `MX-QA-ACCEPTANCE-MOCK-CBT-FULL-KD9N`
(8 questions: 4 MCQ + 2 MSQ + 2 NAT, GATE-CS-2027 marking, seeded by
`scripts/qa/seed-e2e.ts`). The seeded accounts persist so the journey can
be replayed manually:

- `qa.candidate@netprep.test` / `Qa#Mock2026` (candidate)
- `qa.admin@netprep.test` / `Qa#Mock2026` (admin)

## 1. Functional matrix

| # | Prompt 23 requirement | Service-level gate (evidence) | Browser E2E (evidence) | Verdict |
| --- | --- | --- | --- | --- |
| 1 | Exam creation | `gate-exam-builder.txt` — 75/75 (create, blueprint validation, publish, snapshot freeze) | `e2e-03` — the seeded managed exam appears on the candidate dashboard | PASS |
| 2 | Exam configuration | `gate-exam-profiles.txt` — 131 checks (every shipped profile, versioned registry); `gate-exam-builder.txt` (draft edits, republish) | `e2e-04` — instructions screen renders pattern/marking/navigation from the profile | PASS |
| 3 | Question selection | `gate-cbt-content.txt` — 128 checks (verified-published pool, per-attempt seeded randomization); `gate-expansion.txt` — 48/48 (generation pipeline) | `e2e-05` — attempt 2 drew a different randomized paper from the same sections (per-attempt seed verified) | PASS |
| 4 | MCQ answering | `gate-cbt-flow.txt` — 82 checks (save/clear/merge) | `e2e-05/06` — Q1–Q4 single-correct options selected and saved (`Saved · #N` acks) | PASS |
| 5 | MSQ answering | `gate-cbt-flow.txt` (multi-select saves) | `e2e-06` — Q5/Q6 checkbox multi-select saved and acknowledged | PASS |
| 6 | NAT answering | `gate-cbt-flow.txt` (numeric saves) | `e2e-06` — Q7/Q7 numeric fields (7, 3.5, 42) accepted | PASS |
| 7 | Answer persistence | `gate-cbt-session.txt` — 38 checks (ack sequences, resumability); `gate-resilience.txt` — 67 checks (CAS writes, no lost acks) | `e2e-06` — answers survive reloads; `Saved 02:01 PM · #6` etc. | PASS |
| 8 | Review marking | `gate-cbt-flow.txt` (mark for review, clear) | `e2e-05/06` — Q2 "Answered and marked for review" palette state; summary counts it | PASS |
| 9 | Navigation | `gate-cbt-interface.txt` — 42 checks (position persistence, palette laws) | `e2e-06` — Previous/Next round-trip preserves Q7's answer "7" | PASS |
| 10 | Section switching | `gate-cbt-interface.txt` (section tabs, per-section time) | `e2e-06` — QA1 → QA2 → QA3 tab switches with palette section headers | PASS |
| 11 | Time expiration | `gate-cbt-flow.txt` (server-side expiry refuses writes); `gate-resilience.txt` §3 (backdated attempt auto-submits on heartbeat) | Timer counts down live in the runner (19:59 → 19:26 observed) | PASS |
| 12 | Manual submission | `gate-cbt-flow.txt` (submit with client merge, idempotent resubmission) | `e2e-07/14` — submit dialog with exact per-state question counts; confirmed submission redirects to the result | PASS |
| 13 | Auto submission | `gate-resilience.txt` §3 + expiry sweeper queue job; `chaos-reliability.txt` scenario 1 (clock ticks through downtime) | Server-authoritative timer observed after page reload (no client reset) | PASS |
| 14 | Score calculation | `gate-cbt-scoring.txt` — 182 marking/evaluation checks | `e2e-08` — 2.67/16 with GATE partial/negative rules, self-consistent (16.7 % = 2.67/16; accuracy 28.6 % = 2/7) | PASS |
| 15 | Result display | `gate-result-analytics.txt` — 41/41 | `e2e-08/15` — final score, section performance, question-type performance, advanced analysis panels | PASS |
| 16 | Question-bank administration | `gate-qbank-admin.txt` — 42; `gate-ugc-bank.txt` — 162; `gate-gate-cs-bank.txt` — 185; `gate-gate-da-bank.txt` — 213; `gate-admin-dashboard.txt` — 57 (disable/recalculate over HTTP) | Admin accounts seeded; admin UI exercised by the admin gate over HTTP (real sign-in) | PASS |
| 17 | Candidate dashboards | `gate-cbt-dashboard.txt` — 79/79 (summary, trends, release gates, history immunity) | `e2e-03/09/16` — summary tiles, trend chart (2 points after 2 attempts), reattempt flow | PASS |

## 2. Examination-specific validation

| Examination | Required profile | Evidence |
| --- | --- | --- |
| UGC NET | 150 questions, 300 marks, 180 minutes | `gate-exam-profiles.txt` (131 checks) + home-page profile card rendered in `e2e-01`; P1/P2 sectional variants included |
| GATE CS | 65 questions, 100 marks, 180 minutes, official allocation and marking | `gate-exam-profiles.txt` + `gate-cbt-scoring.txt` (182 checks incl. MCQ/MSQ/NAT marking, negative fractions) + `gate-gate-cs-bank.txt` (185) |
| GATE DA | 65 questions, 100 marks, 180 minutes, official allocation and marking | `gate-exam-profiles.txt` + `gate-cbt-scoring.txt` + `gate-gate-da-bank.txt` (213) |

The E2E paper used the GATE-CS-2027 base profile: attempt 1 scored
2.67/16 (16.7 %, 28.6 % accuracy, 2 correct / 5 incorrect of 7 answered),
attempt 2 scored 6.67/16 (41.7 %) — both consistent with the profile's
marking rules and the stored responses, and the dashboard's average/best
tiles (29 %, 42 %) reproduce the same numbers.

## 3. Critical edge cases

| Edge case | Where proven | Verdict |
| --- | --- | --- |
| Refresh while answering | Browser: two reloads mid-exam. Pre-fix run exposed defect **Q-23-3** (up to ~90 s read-only mirror after refresh — fixed and re-verified: post-fix reload resumed instantly at the same question with ack state intact). Unit: 5 new `persistentTabId` tests in `unit-tests.txt` | PASS (after fix) |
| Disconnect during saving | `chaos-reliability.txt` scenario 4 — saves aborted client-side mid-flight in a storm; every acknowledged save durable, no phantom answers | PASS |
| Expired deadline | `gate-cbt-flow.txt` (server-side expiry); `gate-resilience.txt` §3 (backdated attempt auto-submits; post-expiry writes refused without mutation) | PASS |
| Multiple browser tabs | Multi-tab lease protocol (`gate-cbt-session.txt`, 38 checks + 31 unit tests incl. second-tab isolation); browser-observed mirror banner proves demotion works | PASS |
| Simultaneous requests | `gate-resilience.txt` §1 (racing saves: exactly one ack, loser gets 409); `gate-security.txt` (STALE_SAVE_SEQ refusal) | PASS |
| Duplicate submission | `gate-security.txt` (concurrent double submits collapse to one result); `chaos-reliability.txt` scenario 5 (6 concurrent submits → one result, identical scores, single timestamp) | PASS |
| Missing or corrupt questions | `gate-cbt-content.txt` (128 checks: only verified published questions allocate; malformed bodies 400); attempt start never serves corrupt rows (frozen paper snapshot) | PASS |
| Question changes after publication | `gate-cbt-dashboard.txt` ("history is immune to later question-bank edits"); `gate-exam-builder.txt` (snapshot freeze at publish; draft-only edits) | PASS |
| Database restart | `chaos-reliability.txt` scenarios 2–3: postmaster SIGSTOP (freeze) → clean client-visible failures, post-SIGCONT saves succeed, integrity chain intact; all connections `pg_terminate_backend`ed → pool transparently re-establishes. The harness server is intentionally never restarted (shared instance); scenario 1 separately proves application restart mid-exam | PASS |
| Result generation failure | `gate-resilience.txt` §4–§7: corrupt stored result → submit/result fail AND enqueue `result_backfill`; one queue pass regenerates the identical result; retries/backoff/dead-letter and stale-lock recovery verified | PASS |

## 4. Defects found and fixed during this pass

| ID | Severity | Defect | Fix |
| --- | --- | --- | --- |
| Q-23-1 | Critical (environment) | Credential login returned 503 on the preview server — `AUTH_SECRET` absent from the local environment, so NextAuth routes were down and the app silently ran in demo mode | Local `.env` now pins `AUTH_SECRET` + `AUTH_TRUST_HOST`; `.env.example` documents the proxy requirement |
| Q-23-2 | Critical (environment) | DB-backed API routes returned `{"error":"Failed"}` — a stale template `DATABASE_URL=file:...` in the sandbox shell shadowed `.env` (Next.js does not override existing env vars) | Unset the stale variable before spawning servers; deployment docs note the precedence rule |
| Q-23-3 | High (product) | Refreshing mid-exam demoted the runner to a view-only mirror for up to `CBT_SESSION_LEASE_TTL_MS` (90 s) + keep-alive cadence: the reloaded tab drew a fresh random tab id, so the designed `own-lease` rejoin path could never hit | `persistentTabId()` (`src/lib/cbt/session-sync.ts`) stores the tab identity in `sessionStorage` (per-tab, reload-surviving); the guard resolves it at mount. Verified live: post-fix reload reclaims ownership instantly; second tabs still mirror |
| Q-23-4 | Medium (test harness) | `verify-cbt-admin-dashboard` HTTP recalculation and the chaos integrity check broke once `.env` gained `AUTH_SECRET`: the gate signed chains with the ambient secret while the spawned server verified with its hardcoded one | Both processes now pin the dedicated `CBT_INTEGRITY_SECRET`, and `startStandaloneServer` forwards it — the integrity key can no longer desynchronise from ambient env |
| Q-23-5 | Low (UI copy) | Submit dialog: "1 question have no saved answer" | Verb/number agreement fixed ("1 question has … It will be treated as unanswered"); verified live in `e2e-14` |

## 5. Rejected paths observed (negative checks)

- A second tab mirroring a live attempt shows the view-only banner and
  disabled inputs (protocol behaviour verified in the browser; takeover
  and release paths in the session gate).
- Expired attempts refuse writes without mutating stored responses
  (`gate-cbt-resilience.txt` §3).
- Duplicate/triple submissions never double-finalize (chaos scenario 5).
- Unanswered questions are counted distinctly from not-visited ones in
  the submit summary and the evaluated result (both browser attempts).

## 6. How to re-run

```bash
bash scripts/qa/run-acceptance-suite.sh [static|gates-a|gates-b|migration|build|load|chaos|all]
bun scripts/qa/seed-e2e.ts   # re-seed the browser fixture + demo exam
```

Every phase writes fresh evidence into `docs/cbt/qa/evidence/` and prints
a PASS/FAIL summary; a phase (or `all`) exits non-zero on any failure.
