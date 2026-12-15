# Prompt 21 — CBT super administration dashboard

A distinct professional administrative workspace for examination
operations, built on the Prompt 19 RBAC matrix and the Prompt 14/16/20
services. Every surface is permission-gated; every mutation writes the
examination audit trail; nothing in this prompt can silently change a
score or a historical record.

Status: **delivered and verified** — 57/57 checks in
`scripts/verify-cbt-admin-dashboard.ts`, including live-HTTP authorization
checks against the production standalone build.

---

## 1. The control centre (`/admin-cbt`)

New view `src/components/views/admin-cbt-view.tsx` (ViewKey `admin-cbt`),
reachable from the content-CMS header. A slate workspace distinct from the
content admin, with a health banner and seven tabs:

| Tab | Contents |
| --- | --- |
| Overview | the full operational metrics grid + per-family performance + question-quality counters |
| Attempts & incidents | filterable, paginated attempt register; per-attempt investigation dialog |
| Review queue | flagged-results entry point + governance rules explained in-product |
| Audit log | examination audit events + platform security log feeds |
| System | effective runtime configuration, queue depth, dead jobs, one-click queue pass |
| Exports | CSV downloads (coverage / attempts / defects), each audited |
| Modules | navigation into the existing management surfaces + the RBAC notes |

## 2. Dashboard metrics (all displayed, all measured)

From `src/lib/cbt/admin-dashboard.ts` — bounded aggregate queries, no
candidate personal data beyond counts and aggregate scores:

- **Total registered candidates** (and how many have attempts).
- **Active examination sessions**, split into live and expired-still-open.
- **Total examinations** — managed definitions plus profile records —
  with the **published count** for each.
- **Total question-bank records** with status breakdown, active bank
  count, **approved and pending questions** (published vs archived,
  verified vs unverified).
- **Attempts and completion rates** — totals by status, completion
  percentage, per-family breakdown with average scores and average
  percentages.
- **Question quality statistics** — defect reports by status and open
  category, verified/unverified split, append-only revision count.
- **System health indicators** — database reachability + latency, job
  queue depth (queued/due/running/dead), metadata-cache hit rate,
  expired-open session warnings, and an overall healthy/degraded/attention
  verdict with operator notes.

## 3. Management modules (1–13)

The prompt's thirteen modules map onto the platform as follows — existing
deep surfaces are linked from the Modules tab, missing operational
surfaces are delivered here:

| Module | Where |
| --- | --- |
| 1. Examination profiles | Exam builder (Prompt 14) + profile registry |
| 2. Examination scheduling | Exam builder scheduling controls (Prompt 14) |
| 3. Question-bank management | QBank admin (Prompts 9/13) |
| 4. PYQ management | PYQ sources/registers (Prompt 12 era surfaces) |
| 5. Candidate management | candidates metric + accommodations admin |
| 6. Attempt management | **new** attempt register + investigation dialog |
| 7. Result management | **new** review queue + recalculation |
| 8. Question review and appeals | defect-report queue (Prompt 16) + **new** bulk flagging |
| 9. Performance analytics | overview grid + exports |
| 10. User roles and permissions | Prompt 19 RBAC matrix (+2 new permissions, below) |
| 11. Audit logs | **new** dual audit feeds |
| 12. System configuration | **new** system panel |
| 13. Data export and backup | **new** CSV exports |

## 4. Operational capabilities

- **Publish / unpublish exams** — existing audited exam-builder actions
  (Prompt 14), surfaced from the Modules tab.
- **Disable defective questions for future tests** —
  `POST /api/admin/cbt/questions/:id/disable` (qbank.lifecycle): archives
  the question so no future allocation can draw it, reports how many
  submitted attempts already delivered it, audits the action, and
  invalidates this instance's pool cache. Frozen papers of past attempts
  are never edited.
- **Flag affected results for review** — per attempt
  (`POST /api/admin/cbt/attempts/:id/flag`) or in bulk from a defect
  report (`POST /api/admin/cbt/defect-reports/:id/flag-attempts`, bounded
  scan). New `resultFlaggedAt` / `resultFlagReason` columns carry the
  marker (migration `20261215130048_cbt_result_flags`); the stored result
  is byte-identical before and after flagging — verified.
- **Investigate examination incidents** — `GET /api/admin/cbt/attempts/:id`
  returns the stored summary, the integrity-chain verdict, heartbeat-gap
  telemetry, the examination audit events for the attempt and every defect
  report filed against it, read-only.
- **Review question reports** — the Prompt 16 queue (unchanged) plus the
  bulk-flag bridge above.
- **Recalculate results through an authorized, audited process** —
  `POST /api/admin/cbt/attempts/:id/recalculate`
  (`cbt.results.recalculate`): re-scores the SAME frozen snapshot with the
  SAME stored, integrity-verified responses, refuses tampered chains
  (with its own `result.recalculate.refused` audit event), and writes a
  `result.recalculated` audit event with the before/after score on every
  call — even when the score does not change, so a decision to verify is
  itself always on the record.
- **Export question-bank coverage and performance reports** —
  `GET /api/admin/cbt/exports?type=coverage|attempts|defects`, CSV, each
  audited with actor + row count.
- **Never silently change scores or historical records** — enforced three
  ways: the recalculation path cannot touch responses or papers (it can
  only recompute the score from them), every mutation writes the audit
  trail, and flagging is a marker that never edits data. Verified by
  byte-identical before/after comparisons in the gate.

## 5. Authorization (Prompt 19 matrix, extended)

Two new granular permissions, deliberately separated (investigating must
not imply the right to change scores):

- `cbt.attempts.admin` — register, investigation, flagging (super_admin,
  exam_admin).
- `cbt.results.recalculate` — the audited recalculation (super_admin,
  exam_admin).

Plus `audit.read` added to the examination administrator so the control
centre's audit module is usable by the role it is built for. Route gates:
dashboard/register/system use `analytics.read` / `cbt.attempts.admin`
appropriately; exports split by data (`qbank.read` vs
`cbt.attempts.admin`); the queue-pass action requires `users.manage`.
Cross-origin enforcement, size-capped bodies, audit denials and the admin
mutation throttle come from the existing `requireActor` guard.

## 6. Verification

`scripts/verify-cbt-admin-dashboard.ts` — 57 checks:

- **A. Metrics** — coherent dashboard aggregates (completion rate,
  session split, health verdict, family breakdown).
- **B. Register/detail** — filters, search, pagination, integrity verdict,
  joined audit + defect reports.
- **C. Flags** — flagging changes NO stored data (byte-identical
  resultJson/score/responsesJson), writes exactly one audit event, is
  idempotent, unflags cleanly, refuses non-submitted attempts.
- **D. Recalculation** — healthy attempt reproduces the identical score
  (audited, changed=false); tampered chain refused + audited; restored
  chain recalculates.
- **E. Bulk flagging** — bounds respected, audit per attempt, no stored
  data touched.
- **F. Disabling** — archived for future allocation, delivered count
  reported, idempotent, audited, frozen papers untouched; the bank row is
  restored by the harness afterwards.
- **G. System panel** — effective configuration + queue.
- **H. HTTP (production build)** — staff served on dashboard, register,
  detail, recalculation, system, both audit feeds, both CSV exports with
  the documented header; candidates and anonymous requests denied;
  exports carry the attempts the gate created.

Full battery at delivery: unit 492/0 (21 Prompt-20 additions included),
security 98/98, session 38, flow 82, dashboard 79/79, resilience 67,
qbank-admin 42, portable API 37/37, scoring 182, admin-dashboard 57/57,
`tsc --noEmit` src clean, production build green.

## 7. Not claimed

- The register's search and the bulk-flag scan search candidate names and
  frozen papers with bounded `LIKE`/contains scans — correct at current
  scale, but a >100k-attempt platform would want a delivered-question
  index; noted as future work, not silently claimed as free.
- The control centre is a single-page workspace, not a full analytics BI
  suite: per-question difficulty analytics live in the candidate result
  analytics (Prompt 16) and the exports, not duplicated here.
- "Data backup" (module 13) is satisfied by the export CSVs and the
  append-only audit/revision tables; scheduled snapshot backup is a
  deployment concern documented in the Prompt 20 deployment report, not an
  application feature.
