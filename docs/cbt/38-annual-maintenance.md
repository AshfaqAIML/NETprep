# 38 · Annual examination update and question-bank maintenance (Prompt 26)

A long-term maintenance system that lets CS Prep adopt future examination
years — new syllabus taxonomies, new examination profile versions, new PYQ
imports and answer-key verifications — **without breaking existing question
banks or candidate results**.

The governing rule, from the requirements: *never retrospectively
recalculate a candidate result when a profile or question is edited; any
authorized correction must produce a separately auditable result revision.*

## 1 · The annual maintenance workflow (documented)

One `MaintenanceCycle` row per family × exam year walks ten review-gated
stages. A stage only advances when its artifacts exist; every transition is
appended to the cycle's history log and written to the examination audit
trail. Rework moves **backward** (with a mandatory note); forward movement
always goes through the gates.

| # | Stage | Advance requirement |
| --- | --- | --- |
| 1 | `intake` | cycle opened for the family + year |
| 2 | `source_review` | ≥ 1 official source document for the year reviewed as **verified** |
| 3 | `syllabus_diff` | ≥ 1 **accepted** `SyllabusChangeRecord` for the year |
| 4 | `profile_draft` | ≥ 1 draft `ExamProfileRecord` for the year |
| 5 | `migration_plan` | a `QuestionMappingMigration` plan exists — or the accepted diff removes nothing |
| 6 | `migration_apply` | the plan is applied (or rolled back after review) — or nothing to migrate |
| 7 | `verification` | the caller attaches verification evidence (harness report id) |
| 8 | `publication` | ≥ 1 published profile for the year AND the new-exam-year source gate (§2) is clear |
| 9 | `archive` | ≥ 1 checksummed `ExaminationArchive` snapshot for the year |
| 10 | `closed` | terminal — reopen by opening the next year's cycle |

Calendar view: **intake** when the authority publishes the notification →
**source_review** within the week → **syllabus_diff + profile_draft** before
the registration window → **migration + verification** before mock tests go
live → **publication** at registration open → **archive** after results are
released → **closed**.

API: `GET/POST /api/cbt/v1/admin/maintenance/cycles`,
`GET/POST/PUT /api/cbt/v1/admin/maintenance/cycles/[id]`
(GET = stage requirements report, POST = advance, PUT = rework).

## 2 · Official source monitoring and the publication gate

`OfficialSourceWatch` registers every relevant authority document —
notifications, syllabus files, pattern-change notices, answer keys,
eligibility and schedule bulletins — with publication dates, change class
and a change summary. Documents enter as `detected`; only a reviewer can
mark them `verified` (or `rejected`), and a reviewed document can never be
reviewed twice.

**The gate (requirement: "a new exam-year version must require review
before publication"):** `examYearReleaseReadiness(code, year, family)`
reports whether a profile code has any previously published version. A NEW
exam year (no prior published version) is blocked from publication until at
least one source document for that family + year is verified. Continuation
versions of an already-published code carry their first release's evidence
and are not re-gated.

API: `GET/POST .../maintenance/sources`, `POST .../maintenance/sources/[id]`
(review decision).

## 3 · Syllabus change detection

`diffSyllabus(baseline, candidate)` (pure, unit-tested) compares two
profile versions and produces a structured, JSON-serializable diff:

- **unit taxonomy** — `metadata.syllabusUnits` codes when declared, else the
  profile's leaf sections (GATE: GA/EM/CS…). Added, removed and
  **renamed** units (same name, changed code → remap instead of retire);
- **section structure** — added/removed leaf sections;
- **examination pattern** — duration, question count, marks, response-type
  set, negative-marking shape, per-section marks/counts.

`recordSyllabusChange` loads both profile versions from
`ExamProfileRecord`, persists the diff as a `SyllabusChangeRecord`
(`detected`) and rejects no-op diffs (422) and duplicate pairs (409). A
reviewer then accepts or rejects the record; only **accepted** records feed
migration planning and the workflow.

API: `GET/POST .../maintenance/changes`, `POST .../maintenance/changes/[id]`.

## 4 · Question mapping migration and retired topics

`createMigrationPlan` builds explicit, reviewable entries from an accepted
diff: every question mapped to a renamed unit is **remapped** to its new
code; every question on a removed unit **retires** (archive), unless the
reviewer supplies per-unit overrides (`unitMappings`: remap elsewhere or
retire anyway). UGC questions map through `syllabusUnit`, GATE questions
through `gateSection`, so mixed banks behave.

`applyMigrationPlan` is transactional:

- every touched question is updated (remap: new unit code; retire:
  `status = 'archived'`, `isCurrentSyllabus = false`), its `revision`
  counter is bumped and an append-only `QuestionRevision` snapshot is
  written (`changeKind: 'updated' | 'archived'`);
- retired topics are **archived, never deleted** — content, provenance and
  history stay explainable, and archived questions are excluded from every
  paper pool by the existing `status = 'published'` selection;
- a failure anywhere rolls the whole plan back — a migration is never
  partial;
- **frozen papers and results are untouched by construction**: every
  delivered paper was snapshotted into `ExamAttempt.paperJson` at start
  time and scored from that snapshot; migration never reads or writes
  `ExamAttempt` rows (the harness asserts byte-identity across a full
  migration).

`rollbackMigrationPlan` reverses an applied plan **from its own revision
snapshots** (the pre-migration state is the revision the migration itself
wrote over), restoring mapping/status and appending `restored` revisions —
history stays append-only. After a rollback the workflow can plan and
re-apply.

API: `GET/POST .../maintenance/migrations`, `POST/PUT
.../maintenance/migrations/[id]` (apply / rollback).

## 5 · Historical results and auditable result revisions

`authorizeResultRevision` is the only sanctioned correction path for a
submitted result:

- corrections are **enumerated** — `{kind: 'answer_key', questionId,
  revisedKey…}` or `{kind: 'drop_question', questionId, reason}` — never a
  blanket re-run; corrections must target questions of the attempt's frozen
  paper;
- the recomputation replays the candidate's frozen `responsesJson` against
  the frozen paper snapshot (with only the corrected entries applied)
  through the same server-side scoring engine, resolved against the
  **historical** profile version (the exact `ExamProfileRecord` row —
  retired rows stay readable forever);
- before / after / delta persist as a `ResultRevision` row
  (`@@unique([attemptId, revisionNo])`), never by rewriting the
  `ExamAttempt`: the harness proves `resultJson`, `score` and `updatedAt`
  are untouched after two authorized corrections;
- every authorization is audit-trailed (`maintenance.result.revise`).

Consumers keep reading the original result until a release decision says
otherwise — the revision is a separate, auditable view.

API: `GET .../maintenance/result-revisions?attemptId=`,
`POST .../maintenance/result-revisions`.

## 6 · Examination archive

`archiveExamProfile` snapshots a published (or retired) profile version
with its usage statistics — attempt counts, submissions, distinct
candidates, average percentage, paper counts and the section/marking
digest — into a checksummed (sha256), immutable `ExaminationArchive` row.
The profile row itself is **not modified**: historical attempts keep
resolving their exact version. Re-archiving requires `force` and only
refreshes statistics + checksum.

API: `GET/POST .../maintenance/archive`.

## 7 · Year-over-year reporting

`buildYearlyReport(family, examYear)` assembles the six report sections
the annual workflow requires, computed live and read-only:

| Section | Contents |
| --- | --- |
| `syllabusChanges` | recorded / accepted changes, added / removed / renamed units, pattern changes |
| `questionCoverage` | per-bank totals by status, mapped vs unmapped questions, per-unit distribution |
| `pyqAvailability` | PYQ question counts, verified-key coverage, answer-key references, disputed keys, the `PYQSource` registry for the year |
| `questionQuality` | defect reports by status, open vs resolved, resolution rate, editorial verification, disputed answers |
| `examPatterns` | the year's profiles: duration, questions, marks, response types, status |
| `candidatePerformance` | attempts, submissions, abandonments, distinct candidates, average percentage |

Plus `archive.archivedProfiles`. API: `GET
.../maintenance/yearly-report?family=&examYear=`; dashboard overview: `GET
.../maintenance/overview`.

## 8 · Data model

| Model | Purpose |
| --- | --- |
| `OfficialSourceWatch` | monitored authority documents + review state (publication-gate evidence) |
| `SyllabusChangeRecord` | structured diff between two profile versions + review decision |
| `QuestionMappingMigration` | planned / applied / rolled-back remap+retire plan with per-entry audit |
| `ResultRevision` | separately auditable result corrections (before / after / delta) |
| `ExaminationArchive` | checksummed year-end profile + usage snapshots |
| `MaintenanceCycle` | the stage-gated annual workflow state machine |

All six models are audited through `recordExamAudit` (new
`AuditEntityType` values); maintenance actions appear in the examination
audit trail as `maintenance.*`.

## 9 · Verification and operations

- **End-to-end harness**: `bun scripts/verify-maintenance.ts` (npm script
  `exam:verify:maintenance`) — 79 checks against the real database,
  covering the publication gate, source review, syllabus detection and
  duplicate/no-op rejection, migration plan/apply/rollback/re-apply,
  byte-identical frozen results across a migration, two auditable result
  revisions, archive checksums and idempotency, both yearly reports, the
  full workflow stage walk and the audit trail. Fixture questions use a
  fixture-only unit code so the harness can never archive real bank
  content; all fixtures are removed at the end.
- **Unit tests**: `tests/unit/maintenance-core.test.ts` (10 tests) pin the
  pure diff engine — declared units vs section fallback, added/removed
  classification, conservative rename detection, pattern diffing, summary
  counts — and the migration planner's defaults and per-unit overrides.
- **Restoring a sandbox database**: `bun scripts/seed-profile-history.ts`
  materializes the declared `supersedes` predecessor rows that a
  long-lived database accumulates naturally through profile upgrades
  (idempotent; existing rows are never modified).

## 10 · Requirement traceability

| Prompt requirement | Delivered by |
| --- | --- |
| Annual syllabus updates | §3 detection + §4 migration |
| New examination profile versions | workflow stages 3–4 + the existing profile store |
| Historical profile preservation | immutable `ExamProfileRecord` + §6 archive + §5 historical resolution |
| New PYQ imports | existing bank import pipeline + §7 PYQ availability reporting |
| New answer-key verification | `PYQSource` / question verification fields + §7 verified-key coverage + §5 key corrections |
| Syllabus change detection | §3 `diffSyllabus` + `SyllabusChangeRecord` |
| Question mapping migration | §4 planner / apply / rollback |
| Retired topic handling | §4 archive-not-delete + pool exclusion |
| Question revision history | `QuestionRevision` appended by every migration action |
| Examination archive | §6 |
| Year-wise analytics | §7 |
| Official source monitoring | §2 |
| Review before publication (new exam year) | §2 gate + workflow stage 8 |
| No retrospective result recalculation; auditable revisions | §5 |
| Year-over-year reporting (six areas) | §7 |
| Documented annual maintenance workflow | §1 + this document |
