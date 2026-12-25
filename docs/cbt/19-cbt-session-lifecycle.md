# 19 — CBT Session Lifecycle (Prompt 7)

**Status:** implemented and verified on 2026-12-13 against live PostgreSQL 17.5.
**Commits:** `d03e9ab`, `8973f23`, `670f6de`, `c952c96` (+ tests `2715308`, and this document).
**Scope:** the reliable, server-authoritative examination session — explicit autosave acknowledgements, stale-tab overwrite protection, the cross-tab guard, automatic finalization without the browser, heartbeat telemetry, and refresh/resume — per the Prompt 7 brief: *"Create reliable exam sessions that remain correct when candidates refresh, reconnect, open multiple tabs or experience network interruptions."*

The Prompt 5 governing constraint (*no exam-specific conditions — all rules through the configuration engine*) continues to hold: nothing in this prompt branches on an exam family. The one new behavioural knob — the confirmation grace for configurations that disable auto-submit — is a uniform platform policy, deliberately not exam-specific.

---

## 1. What was delivered

| # | Capability | Brief requirement | Where |
|---|---|---|---|
| 1 | `saveSeq` — every acknowledged save returns a strictly increasing sequence number derived from the integrity chain; the runner surfaces it per save (`Saved 12:04 · #7`) with the pending queue depth while saving | "Autosave with explicit save acknowledgements" | `attempt.ts`, `types.ts`, `exam-runner-view.tsx` |
| 2 | Optimistic concurrency: saves carry `baseSaveSeq`; a base older than the stored sequence (stale tab / replayed request) is refused with 409 `STALE_SAVE_SEQ`, the state is untouched, and the client reloads the authoritative answers | "Version or sequence numbers to prevent stale tab overwrites" | `attempt.ts`, `api.ts` (`ApiError`), runner |
| 3 | Cross-tab session guard: the first tab owns the session, further tabs mirror read-only (banner, mirrored clock/position/acks, disabled inputs, no writes), with immediate takeover on owner close and TTL-based takeover on owner crash | "Multiple browser tabs" | `session-sync.ts`, `multi-tab-guard.tsx`, runner |
| 4 | Automatic finalization sweeper — expired attempts finalize with the browser gone; `autoSubmitOnExpiry: false` attempts wait out a 24 h confirmation grace, then finalize as abandoned | "Automatic submission … even when the candidate's browser has closed. Do not rely on browser JavaScript or ephemeral server timers." | `sweepExpiredAttempts()`, `/api/cron/cbt-sweep`, `vercel.json`, `scripts/sweep-expired-attempts.ts` |
| 5 | Scheduled processing compatible with the deployment environment: a Vercel Cron entry (daily, Hobby-plan compatible), a `CRON_SECRET`-guarded HTTP endpoint, and a CLI twin for any other scheduler | same | `route.ts`, `vercel.json`, CLI |
| 6 | Heartbeat gap telemetry: a beat arriving > 90 s after the previous one is counted in the integrity state (inside the same update, so it cannot race a save); audit telemetry only, never punitive | session resilience | `attempt.ts` |
| 7 | Refresh and resume: re-entering the attempt resumes the same live session with the saved answers and the latest acknowledgement (re-verified end-to-end) | "Recovery after page reload", "Reconnection and resume" | verification suite |
| 8 | Per-section time chip behind the frozen `showSectionTimer` configuration (both shipped profiles set `false`, so the chip is verified machinery, not shipped UI) | Prompt 6 leftover | `status.ts` (`sectionTimeSpentSec`), runner |

## 2. Save acknowledgements and stale-tab protection

The integrity chain has counted every persisted save since Prompt 4 (`savedCount` inside `integrityJson`). Prompt 7 surfaces it: `CbtAttemptState.saveSeq` is now part of every attempt payload, so each save response carries a monotonic acknowledgement. The runner displays it per save; a mirroring tab can display the owner's acknowledgement without talking to the server; and the sweeper preserves it through finalization.

On top of the ack sits optimistic concurrency. Every runner save now sends `baseSaveSeq` — the last sequence it has seen acknowledged. The server refuses a write whose base predates the stored sequence with 409 `STALE_SAVE_SEQ` (additive error code; the first-party request/response shapes are otherwise unchanged, and legacy clients that omit the field are unaffected). The refusal leaves responses and the stored sequence untouched; the runner reacts by dropping its stale queue and reloading the authoritative answers. The same check covers replayed requests: a replay carries an old base. This is the answer to the brief's *"version or sequence numbers to prevent stale tab overwrites"* — the tab that went to sleep cannot clobber the tab that kept working.

## 3. The cross-tab guard

The official examinations run on locked-down clients where two windows cannot show the same paper; CS Prep runs in an ordinary browser, so the guard is a lease protocol between tabs of the same browser profile:

- **One owner.** The first tab to open an attempt claims a localStorage lease and broadcasts over a `BroadcastChannel`; storage events are the fallback transport (and carry the lease as the durable truth — the same mechanism serves browsers without `BroadcastChannel` support).
- **Mirrors never write.** A tab that finds a fresh foreign lease renders read-only: banner, mirrored clock, mirrored position, mirrored save acknowledgement, disabled inputs and submit, no autosave/heartbeat/expiry finalization, and read-only server polls so responses stay honest. All runner write paths are gated on the role, and the mirror's periodic polls are GETs.
- **Takeover.** A graceful owner close (release message / lease removal) hands over immediately; a crashed owner (no refresh within the 90 s TTL — three heartbeat cadences) is detected by the mirror's keep-alive or by observing a stale lease, and the mirror takes over and reloads the authoritative payload.
- **Deterministic races.** Two near-simultaneous claims converge on exactly one owner: the settle window re-reads the lease, and `resolveClaimConflict` breaks any remaining tie by earliest claim time, then tab id — both tabs reach the same verdict without communication (unit-verified from both perspectives).
- **Finality travels.** The owner broadcasts `status: submitted` (and the runner publishes it before navigating away), so mirrors route to the result view too.

**Recorded honestly:** the guard is advisory and client-side. The server still accepts writes from any tab the candidate owns — enforcing single-writer server-side would require lease state on the server and is not what the brief asks of a practice platform. The `STALE_SAVE_SEQ` check (§2) is the server-side backstop that makes an unguarded second tab harmless: it can save, but only against the current sequence, and its stale overwrites are refused.

## 4. Automatic finalization

Lazy finalization (every read and mutation of an attempt finalizes it once its clock has run out) covers candidates who return. The sweeper closes the remaining gap — the candidate may never open the browser again:

- `autoSubmitOnExpiry: true` (the default) — finalize at expiry, exactly like the lazy path, reason `timer_expired`.
- `autoSubmitOnExpiry: false` — the attempt stays in progress inside a uniform 24 h confirmation grace (the candidate may still be facing the confirmation dialog; saves are already no-ops and the clock reads zero). Past the grace, the row is finalized as `timer_expired`.
- Finalization is the same idempotent compare-and-set as the lazy path; re-sweeping or racing a returning candidate is safe.
- Resilience: a corrupt snapshot or a tampered response chain is counted in the sweep summary's `failed` bucket and skipped — one damaged row never aborts the sweep. Integrity failures are audited by the finalizer exactly as on the interactive path (verified: an `attempt.integrity-failure` audit event is written and the row is left for operator follow-up).

Scheduling: `vercel.json` registers `/api/cron/cbt-sweep` daily at 03:00 UTC (once-a-day, compatible with Vercel Hobby). The endpoint requires `Authorization: Bearer $CRON_SECRET` when the variable is set and fails closed in production without one; Vercel Cron attaches the header automatically. The CLI twin (`bun scripts/sweep-expired-attempts.ts`, `--dry-run`, `--limit`) serves any other scheduler. Nothing relies on browser JavaScript or in-memory state — the sweeper only needs the database.

## 5. Heartbeat telemetry

A heartbeat arriving more than `CBT_HEARTBEAT_GAP_MS` (90 s — three client cadences, tolerating lost beats) after the previous one increments `heartbeatGaps` inside the same `updateMany` that writes `lastHeartbeatAt`, so the counter can never race a concurrent save. It is audit telemetry (browser sleep, hibernation, connection loss) — never punitive on a practice platform. Rows without an integrity chain yet are skipped until their next save backfills it.

## 6. Attempt concurrency policy (recorded honestly)

Duplicate-attempt protection: `startAttempt` resumes the single live `in_progress` attempt per candidate and profile instead of creating a second one (re-verified: a refresh resumes the same session with the same answers and acknowledgement). This is a uniform platform policy — deliberately not exam-specific, per the Prompt 5 constraint. The brief's "configurable attempt policies" would mean per-profile attempt-count limits; that requires a profile schema version bump (checksummed profiles are immutable history), so it is recorded as a follow-up rather than half-added now.

## 7. Verification (all executed 2026-12-13, live PostgreSQL 17.5)

| Suite | Result |
|---|---|
| `bun test tests/unit/` | **242 pass / 0 fail** (967 assertions; 216 pre-existing + 26 new in `cbt-session.test.ts`) |
| `bun scripts/verify-cbt-session.ts` (new, `exam:verify:session`) | **All 38 checks passed** |
| `bun scripts/verify-cbt-interface.ts` (regression) | All 42 interface checks passed |
| `bun scripts/verify-cbt-flow.ts` (regression) | All 82 flow checks passed |
| `bun scripts/verify-cbt-data-foundation.ts` (regression) | ALL 77 CHECKS PASSED |
| `bun scripts/verify-cbt-content.ts`, `verify-exam-profiles.ts` (regression) | pass |
| `bun run build` | exit 0 — 50/50 static pages (count unchanged); one new dynamic route, `/api/cron/cbt-sweep` |
| `tsc --noEmit` | clean for all application code |

The 38 session checks cover, in order: acknowledgement monotonicity and stability (8), heartbeat gap telemetry (3), optimistic concurrency including refusal immutability and legacy compatibility (5), the sweeper — auto-submit, in-grace confirmation with no-op saves and manual finalization, past-grace abandonment, idempotent re-sweep, untouched non-expired/submitted rows, corrupt and tampered rows counted as failed with the tampering audited, a live attempt still submittable after a sweep (18), and refresh/resume (3). The brief's simulation matrix maps as follows: *browser refresh* → resume checks; *internet disconnection* → save-error path with re-queue plus the pending-queue ack display (the runner's retry logic, unchanged from Prompt 6 and still covered by its build); *expired session* and *timer expiry* → sweep and lazy-finalization checks; *concurrent requests* → the compare-and-set finalization and chain verification; *multiple browser tabs* → the unit-verified guard protocol plus the `STALE_SAVE_SEQ` server backstop; *duplicate submissions* → idempotent submit (regression, Prompt 4/5/6 suites); *server restart* → all state is in PostgreSQL, every suite runs as a fresh process against the database, and the sweeper needs no memory.

## 8. Out of scope (next prompts)

- **Prompt 8 — marking and evaluation engine**, per the master brief. A server-side evaluator with per-profile rules already exists (`scoreExam`, Prompt 4/5); the next prompt should audit the brief's Prompt 8 requirements against it and close any gap rather than rebuild.
- Candidate-facing labelling of platform policies (P-2 autosave, the new save acknowledgements) — F-3 follow-up.
- Server-side single-writer lease enforcement (the guard is advisory; see §3).
- Per-profile attempt-count policies — requires a profile schema version bump (§6).

## 9. File map

**New:** `src/lib/cbt/session-sync.ts`, `src/components/cbt/multi-tab-guard.tsx`, `src/app/api/cron/cbt-sweep/route.ts`, `scripts/sweep-expired-attempts.ts`, `scripts/verify-cbt-session.ts`, `tests/unit/cbt-session.test.ts`, `vercel.json`, `docs/cbt/19-cbt-session-lifecycle.md`.

**Modified:** `src/lib/cbt/attempt.ts` (saveSeq, heartbeat telemetry, `baseSaveSeq` optimistic concurrency, `sweepExpiredAttempts`, `CBT_HEARTBEAT_GAP_MS`, `EXPIRY_CONFIRMATION_GRACE_MS`), `src/lib/cbt/types.ts` (`CbtAttemptState.saveSeq`), `src/lib/api.ts` (`ApiError` with code/status, `baseSaveSeq` in the save body), `src/components/views/exam-runner-view.tsx` (ack chip + pending queue, multi-tab wiring, section timer, stale-save recovery), `src/lib/cbt/status.ts` (`sectionTimeSpentSec`), `src/lib/cbt/ui-config.ts` (`CBT_MIRROR_POLL_MS`), `package.json` (`exam:verify:session`).

No model, migration, question bank or legacy route was touched; all changes are additive.
