# ADMIN-GUIDE — Operating the unified CBT system

For staff: administrators (`admin`), examination administrators
(`exam_admin`), super administrators (`super_admin`) and content
reviewers (`reviewer`). Candidate-facing usage is covered in
`CANDIDATE-GUIDE.md`; deployment in `PRODUCTION-DEPLOYMENT.md`.

---

## 1. Signing in and roles

- Staff sign in with the same credentials flow as candidates; the role
  on the account gates the administrative surfaces.
- If `ADMIN_EMAILS` is set, registration and sign-in for those staff
  identities are allowlisted — configure it on production.
- Role capabilities:
  - **admin / super_admin** — full administrative surface: bank
    governance, result review flags, recalculation, exports, system
    panel.
  - **exam_admin** — examination builder + the administration
    dashboard (metrics, register, incidents, recalculation, exports).
  - **reviewer** — question review queue and verification workflow.
- Every administrative mutation is audited (actor, action, target,
  HMAC-digested IP). The audit trail is append-only — treat it as the
  system of record for governance.

## 2. The administration dashboard (admin-cbt view)

Open **Admin → CBT** in the header. Panels:

- **Control centre** — attempts, completion rate, active-session split,
  job-queue gauges, quality counters. A quick "is anything on fire"
  view on exam day.
- **Attempt register** — every attempt with filters (status, search,
  flagged), pagination and integrity-chain status per row.
- **Incident detail** — one attempt: frozen paper, responses, score,
  joined audit events and any defect reports.
- **System operations panel** — effective runtime configuration
  (concurrency caps, rate limits, job caps) and queue depth.

### Result governance

Results are immutable; governance operates on flags and audits:

- **Flag / unflag a result** — surfaces the attempt for review; changes
  zero stored score bytes (verified byte-identical in the suites).
- **Recalculate** — re-runs the frozen paper through the marking
  engine. A healthy attempt recalculates to the identical score
  (`changed=false`); an attempt whose integrity chain was tampered with
  is **refused** with its own audit entry. Restoring the chain lets the
  recalculation proceed.
- **Bulk flag from a defect report** — one audited action flags every
  submitted attempt that delivered a defective question (scan-bounded).
- **Question disabling** — archives a defective question for future
  paper generation; already-delivered papers keep it (their snapshots
  are frozen), and the action reports how many attempts received it.
- **Exports** — CSV of attempts/results with the documented column
  shape.

## 3. Building and scheduling examinations (Prompt 14 builder)

Admin → Exam Builder. A managed examination wraps a profile code with
scheduling and policy:

1. **Blueprint** — sections, question-type mix, marking; either derive
   from an official profile or compose.
2. **Schedule** — window (`opensAt`/`closesAt`), registration
   requirement, per-candidate attempt limit.
3. **Release policy** — when results become visible after submission:
   immediate, at a fixed time, or manual release from this dashboard.
4. **Publish** — the examination appears in the catalogue (curated
   mocks), honours registration (`/api/exams/[code]/register`) and shows
   `resultPendingReason` on the candidate dashboard until release.

## 4. Question-bank administration

Day-to-day flows (content operations at scale live in
`QUESTION-BANK-GUIDE.md`):

- **Review queue** — questions pending verification; approve
  (verificationStatus → `verified`) with confidence/answer source, or
  reject with notes.
- **Defect reports** — candidate-submitted reports from the result
  screen; triage into the flows above (flag attempts, disable
  question, or dismiss).
- **Quality counters** — dashboard tiles for published/pending/
  rejected and defect-report backlog.

## 5. Examination-day operations

- **Watch** the control-centre metrics and `/api/health` (uptime
  monitor should already page you — `PRODUCTION-DEPLOYMENT.md` §7-8).
- **Accommodations** — authorized compensatory time and assistive
  settings are granted per candidate (Prompt 22); grant only against
  real authorization — every grant is audited.
- **Stuck sessions** — the register shows live attempts; expiry is
  enforced server-side and the daily sweeper finalizes anything left
  behind. You rarely need to touch a live attempt; if you do, prefer
  flags/notes over data edits — the integrity chain will catch
  tampering.
- **Incidents** — capture attempt ids; the incident detail view plus
  the audit feed is the evidence pack.

## 6. What you can safely do — and what not to do

Safe (audited paths): flag/unflag, recalculate, disable-for-future,
bulk-flag, exports, builder scheduling, review-queue verdicts,
accommodation grants.

Never: direct SQL edits to `ExamAttempt`/`Question` on production (they
carry frozen snapshots, fingerprints and integrity chains — the
recalculation gate exists precisely so you never need to), deleting
audit rows (append-only by design), or editing a released result.

## 7. Verification hooks for administrators

After any administrative change, the focused suites can be replayed
against a staging database (never production data):

```bash
npm run exam:verify:admin-dashboard   # governance gates (Prompt 21)
npm run exam:verify:production        # full acceptance (Prompt 24)
npm run qa:acceptance                 # phaseable release suite (Prompt 23)
```
