# 26 — Advanced Examination Builder (Prompt 14)

Deliverable report for the administrator's examination creation and
management system. Implementation: `src/lib/exam-builder/`, admin API under
`src/app/api/admin/exams/`, candidate delivery through the existing CBT
stack, admin UI tab **Exam Builder** in the Admin CMS.

## What was built

Administrators compose **managed examinations** (`ExamDefinition` rows) on top
of the frozen profile engine. A managed exam is a **blueprint** — a plain,
versioned JSON document describing how to assemble a paper — plus delivery
controls. It reuses the entire CBT delivery stack (instructions view, runner,
palette, integrity chain, scoring, results) by presenting itself as a
profile **derived on the fly** from the blueprint and the base profile's
interface defaults.

### Creation functions (prompt §Functions)

| Lever | Implementation |
| --- | --- |
| Existing question banks | blueprint `bankCodes` scopes the whole pool; section source strategy `bank` |
| Syllabus-based selection | section source `syllabus_unit` with official unit codes (P2-U01…, GATE-CS-S0…) |
| Topic-based selection | section source `topic` with editorial Topic ids |
| Randomized question selection | section source `random` with optional paper / GATE-area filters, seeded shuffle |
| Difficulty distribution | per-section `difficultyMix` (exact counts, interleaved across the section) |
| Question-type distribution | per-section `typeMix` (exact MCQ/MSQ/NAT counts) |
| Marks distribution | per-section `marksDistribution` (exact mark slots per response type) |
| Section-wise configuration | a paper is 1-10 sections, each with its own source, distributions and duplicate policy |
| Full-length blueprints | any blueprint can be full length; `full_length` mode documents the intent |

### Examination modes (prompt §Examination modes)

`full_length`, `sectional`, `subject`, `topic`, `pyq`, `pyq_full_paper`,
`adaptive`, `custom` — all eight are first-class modes with mode-specific
semantic validation (single-section modes, PYQ source enforcement, paper-id
requirement for previous-year full papers).

**Adaptive practice** provisions a difficulty-ladder paper (starts at the
configured difficulty, ramps one step every third of the paper, clamped at
hard). Mid-paper per-answer adaptivity would contradict the frozen-paper CBT
delivery model that guarantees refresh stability, so the mode is realized as
a ladder allocation; per-question adaptivity is explicitly out of scope for
this delivery model (see "Not claimed").

### Question allocation (prompt §Question allocation)

- **Controlled randomization**: mulberry32 seeded PRNG (shared with the
  Prompt-13 engines). `perAttemptSeed: true` serves every candidate a
  different paper; a **stable seed** serves everyone the identical paper.
  Both reproduce deterministically for a given seed.
- **No unintended repeats**: the allocator keeps a paper-global used-set.
  A section may opt in with `allowDuplicates: true` — repeats then carry an
  instance suffix (`<questionId>::d2`) so every delivered question id stays
  unique downstream (responses, integrity chain, palette, scoring all key by
  delivered id).
- **Allocation recording**: `ExamAttempt.allocationJson` stores, at attempt
  start: question id, stable question code, editorial revision, dedup
  fingerprint, section, marks and instance for every delivered question —
  the "question ids and versions" the prompt requires.
- **Refresh stability**: the paper is frozen into `paperJson` at attempt
  creation; a refresh resumes the same attempt (byte-identical paper) and the
  in-progress resume path **bypasses every new-start gate** (registration,
  attempt limit) so a candidate mid-attempt can never be locked out.

### Administrative controls (prompt §Administrative controls)

Draft → publish → archive lifecycle with scheduling, registration windows,
attempt limits, visibility, instructions and result release:

| Control | Behaviour |
| --- | --- |
| Draft and publish | blueprint editable only while draft; publishing freezes + versions it |
| Schedule | `availabilityStart` in the future → status `scheduled`; opens automatically at the instant (computed live, no sweeper needed) |
| Registration windows | `registrationRequired` + window; candidates self-register via `POST /api/exams/[code]/register` |
| Attempt limits | `attemptLimit` (1-50 or unlimited), counting submitted + in-progress attempts |
| Availability | window open/upcoming/closed states enforced on every start |
| Visibility | `public` (catalogue), `link` (startable by code, not listed), `staff` (staff sessions only) |
| Instructions | blueprint instructions appended after the base profile instructions and frozen with it |
| Result release | `auto` on submit; `manual` until the admin release action; `scheduled` at a configured instant |
| Archive | blocks new starts; live attempts continue and finish on their frozen papers |

### Examination security (prompt §Examination security)

- Publishing copies `blueprintJson` verbatim into `snapshotJson` and records
  the base profile version + checksum. **Every delivery path reads the
  snapshot only.** Blueprint edits on a published exam are rejected with
  `PROTECTED`; unpublishing is possible only while zero attempts exist
  (`ATTEMPTS_EXIST` otherwise).
- Attempts resolve their delivery profile by rebuilding it from the frozen
  snapshot and the captured base-profile version — so later profile or
  blueprint changes cannot alter a live or historical attempt.
- Source-question edits never affect a delivered paper (the paper snapshot
  is byte-frozen at start) — verified end-to-end by mutating a pool question
  mid-attempt and comparing the frozen paper.

## Candidate experience

Managed exams appear in the Mock Tests catalogue as **profile-shaped
entries** (the standard cards render them) with a "Curated mock tests"
section overlaying builder metadata: mode badge, availability window,
registration state (with an in-card Register action), attempts-used counter
and a start gate that explains exactly why an exam cannot start right now.
Starting uses the same `POST /api/exams/attempts` route — codes in the
managed `MX-` namespace branch to the managed start path; everything else
falls through to the profile registry unchanged.

## Data model (migration `20261215033316_exam_builder_management`)

- `ExamDefinition` — code, title, mode, base profile (+version/checksum at
  publish), status, `blueprintJson` (draft), `snapshotJson` (frozen), all
  delivery controls, computed totals, `blueprintVersion`.
- `ExamRegistration` — candidate self-registration inside the window
  (`@@unique([examDefinitionId, userId])`).
- `ExamAttempt` additions — `examDefinitionId` (SetNull) and
  `allocationJson`.

## API surface

Admin (staff-gated via the qbank actor gate; read → `qbank.read`, edit →
`qbank.author`, lifecycle → `qbank.lifecycle`):

- `GET/POST /api/admin/exams` — listing with stats / create (`?catalog=1` for
  the builder form data: profiles, banks, units, topics, PYQ years, modes)
- `GET/PATCH /api/admin/exams/[id]` — detail (blueprint + snapshot +
  requirements + stats) / edit draft or live controls
- `POST /api/admin/exams/[id]/publish | unpublish | archive | release-results`
- `GET /api/admin/exams/[id]/preview?seed=` — assemble a real paper from the
  blueprint/snapshot, never persisted

Candidate:

- `GET /api/exams` — managed cards in `managedExams` + entries/upcoming
- `GET /api/exams/[code]` — synthesized profile detail (MX- codes)
- `POST /api/exams/[code]/register` — self-registration
- `POST /api/exams/attempts` — unified start (managed branch)
- `GET /api/exams/attempts/[id]/result` — unchanged route; managed results
  pass through the release-policy gate inside `getAttemptResult`

Every mutation is audited (`ExamAuditEvent`): create, update, publish,
unpublish, archive, release_results, register, attempt_start.

## Verification

- `tests/unit/exam-builder-core.test.ts` — 30 tests: slot expansion
  (distributions, adaptive ladder, interleaved difficulty), blueprint
  validation (mode constraints, distribution sums, manual + duplicates,
  stable-seed requirement), source filtering, allocation (exact
  distributions, global duplicate policy, instance suffixing, seeded
  reproducibility, manual order preservation, shortfall errors, unverified
  exclusion, requirement reports), derived-profile consistency + engine
  validation, release policy.
- `scripts/verify-exam-builder.ts` — 75 end-to-end checks against the live
  database, self-cleaning: full draft→publish→archive walk with every
  selection lever, PYQ + adaptive modes, seeded preview determinism, freeze
  and protection guarantees, catalogue surfacing, registration gating,
  allocation recording, refresh stability (byte-identical paper), source-edit
  immunity, attempt limits, all three result-release policies, scheduling
  windows, staff visibility, archive semantics, audit trail, admin stats.
- Full regression: 389 unit tests, 48/48 expansion, 82 flow, 38 session, 182
  scoring, 42 interface, 77 data-foundation, 42 qbank-admin, 162+185+213
  bank, content complete, all profiles verified — all green.

## Not claimed

- **True per-answer adaptive delivery** (CAT-style item-level adaptivity)
  requires a fundamentally different delivery model than frozen papers;
  the `adaptive` mode provisions difficulty-ladder papers instead.
- Option-order shuffling is applied at attempt freeze time (ids travel with
  their texts) — the frozen snapshot keeps it stable per attempt, but all
  candidates with per-attempt seeds see different option orders by design.
- PYQ full papers draw from imported PYQ rows (`isPYQ`, `pyqPaperId`); the
  platform's PYQ import coverage determines what `pyq_full_paper` can build.
- Bulk operations (bulk archive, bulk publish) are deliberately absent:
  publishing freezes content and deserves the same one-at-a-time care as the
  Prompt-13 review queue.
