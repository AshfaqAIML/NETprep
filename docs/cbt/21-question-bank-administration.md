# 21 — Question-Bank Administration and Content Operations (Prompt 9, restored)

> **Restoration note.** This prompt's original implementation was completed
> before 2026-12-13 but lost, along with the repository, in the environment
> incidents of that day (two sandbox rebuilds; see the Prompt 10 report).
> This document describes the restored implementation, rebuilt from the
> surviving Prompt 4 foundations, the requirement specification and the
> recovered database state. The restored code re-validated cleanly:
> 42/42 verification-suite checks, 272/272 unit tests.

## Objective

Provide an administrative question-bank management system for the UGC NET,
GATE CS and GATE DA question banks: a staff-gated API surface with an
audited editorial workflow, technical validation, executable answer
verification, duplicate detection, syllabus coverage reporting, import in
JSON / CSV / Excel-compatible formats, export in the same, and bank
lifecycle management.

## What was built

### 1. Staff authorization (`src/lib/qbank/admin-auth.ts`)

Every administrative question-bank route goes through one gate. Two staff
roles live on the `User` row:

| Role      | Access |
|-----------|--------|
| `admin`   | full content-operations access — all modules, import/export, bank management, archive/restore, bulk status changes |
| `reviewer`| editorial access — read everything including answer keys, create/edit questions, run verification, work the review queue; no bank lifecycle, import/export or archive/restore |

Everyone else (including the unauthenticated demo-user fallback the
candidate app relies on) is refused. The role is re-read from the database
at gate time, so promotion takes effect on the next request even if the
JWT still carries the old role. Role assignment paths: the
`ADMIN_EMAILS` comma-separated allowlist and
`scripts/promote-admin.ts`.

### 2. Verification harness (`src/lib/qbank/verification.ts`)

Two stages share one module (pure TypeScript, no database imports, used by
the CLI validator, the unit tests and the API routes):

- **Structural validation** — required fields, option count and
  distinctness, correct-answer existence per response type (single /
  multiple / numeric, including NAT tolerance and precision bounds),
  explanation quality (≥ 80 characters), presentation consistency
  (passage/table/code/mathematical), source and rights metadata
  (previous-year questions must reference an official answer key),
  syllabus mapping, and the no-PYQ-claims rule for practice content.
- **Executable answer verification** — independent re-computation of
  computed answers: math expressions (identifier-allowlisted evaluator),
  SQL over an in-memory SQLite engine, DFA simulation, graph algorithms
  (MST weight, shortest path, connectivity, acyclicity, bipartiteness) and
  Boolean truth tables. Authored `code` programs run only in the CLI
  validator — an HTTP endpoint never spawns authored processes.
  `tieToCorrectOption` ties the verified result to the keyed option via a
  normalised `answerMatch` or numeric containment.

### 3. Audited workflow engine (`src/lib/qbank/admin-service.ts`)

The editorial state machine — draft → review → published → archived, with
restore — driven only through `applyWorkflowAction` (and its bulk wrapper):

- `submit-review` runs the technical gate (structural + answer
  verification) before a draft may enter editorial review.
- `approve` stamps `verified`, `verifiedAt`, `verificationStatus`
  (`expert_verified` when verification evidence exists, `cross_verified`
  otherwise), `reviewedBy` and review notes, then publishes.
- Approval is blocked while a question carries verification evidence that
  has not actually been verified (`VERIFICATION_REQUIRED`).
- `reject` returns to draft keeping history; `reset` clears verification;
  `archive` soft-deletes; `restore` brings archived rows back to review.
- Every transition appends a `QuestionRevision` snapshot and an
  `ExamAuditEvent` record; the live row is the single source of truth.

Candidates never receive draft or unapproved questions because the CBT
pool selects on `status = 'published'` only.

### 4. Bank lifecycle (`src/lib/qbank/banks.ts`)

Audited transitions `active → frozen → retired` with unfreeze allowed
while not retired; retirement is terminal (retired banks keep their rows
for audit and frozen-paper history). Assignment into non-active banks is
refused. Bank statistics break down totals by status, source type,
difficulty and response type.

### 5. Spreadsheet interchange (`src/lib/qbank/spreadsheet.ts`)

A dependency-free CSV parser/serialiser (RFC-4180-style quoting) for the
simple-field contract — single-response questions with the classification
columns — plus a SpreadsheetML 2003 (`.xls`) exporter that Excel renders
natively. Both lanes convert to/from `InterchangeQuestion` objects, so
validation, fingerprint duplicate detection and revision snapshots behave
exactly as in the JSON pipeline (schema-versioned interchange document,
`BANK_INTERCHANGE_SCHEMA_VERSION = 1`).

### 6. API surface (`/api/admin/qbank/**`)

| Route | Permission | Purpose |
|---|---|---|
| `GET overview` | `qbank.read` | dashboard: totals by status/source/paper, banks, review queue |
| `GET/POST banks` | `qbank.read` / `qbank.banks` | list banks (with stats), ensure a bank |
| `POST banks/status` | `qbank.banks` | audited lifecycle transition |
| `POST banks/assign` | `qbank.banks` | idempotent bulk assignment (dry-run supported) |
| `GET/POST questions` | `qbank.read` / `qbank.author` | list (answer material stripped) / create draft |
| `GET/PATCH questions/[id]` | `qbank.answerKeys` / `qbank.author` | full detail / audited edit |
| `POST questions/[id]/status` | `qbank.review` (+`qbank.lifecycle` for archive/restore) | one workflow action |
| `GET questions/[id]/history` | `qbank.read` | append-only revision snapshots |
| `POST questions/[id]/verify` | `qbank.verify` | re-run the harness, persist the status |
| `POST questions/bulk` | `qbank.review` / `qbank.lifecycle` | apply one action to ≤ 200 rows |
| `GET duplicates` | `qbank.read` | content-fingerprint duplicate groups |
| `GET coverage` | `qbank.read` | per-unit coverage vs profile requirements |
| `POST import` | `qbank.import` | JSON interchange document or CSV lane |
| `GET import/template` | `qbank.import` | empty template (CSV / SpreadsheetML) |
| `GET export` | `qbank.import` | JSON / CSV / SpreadsheetML export |
| `GET sources` | `qbank.read` | source register: provenance profile + PYQ integrity exceptions |

The legacy `/api/admin/questions/review` surface is hardened: the queue read
is staff-only and the approve/reject/reset actions route through the
audited workflow engine instead of a raw `updateMany`.

### 7. Profile registry repair

The seed profiles were re-versioned to **1.2.0** (effective 2026-12-13)
to repair the drift against the published 1.1.0 `ExamProfileRecord` rows;
`scripts/sync-exam-profiles.ts` now reports 25/25 unchanged with zero
immutable drift. Registry tests were made version-agnostic: code-only
resolution returns the latest published version; code+version pins the
immutable historical row.

## Verification

```
$ bun scripts/verify-qbank-admin.ts
[1] Staff authorization .................... 8 PASS
[2] Audited workflow engine ................ 16 PASS
[3] Bank lifecycle and interchange formats . 15 PASS
[4] Version-agnostic profile registry ...... 5 PASS
All 42 checks passed.

$ bun test tests/unit/
272 pass, 0 fail — 1089 expect() calls across 16 files
```

The suite exercises: role permission separation (admin vs reviewer vs
student vs unauthenticated), promotion without re-login, the
verification-gated workflow (a computed question whose math evidence is
broken cannot even enter review; repairing the metadata re-verifies),
illegal transitions, append-only revision history, terminal retirement,
duplicate detection, CSV/SpreadsheetML round trips, and the
version-agnostic profile resolution.

## Files added or changed

- `src/lib/qbank/verification.ts` — verification harness (new)
- `src/lib/qbank/admin-auth.ts` — staff authorization (new)
- `src/lib/qbank/admin-service.ts` — audited workflow engine (new)
- `src/lib/qbank/route-helpers.ts` — route gate + error shape (new)
- `src/lib/qbank/spreadsheet.ts` — CSV + SpreadsheetML interchange (new)
- `src/lib/qbank/banks.ts` — audited bank lifecycle transitions (extended)
- `src/app/api/admin/qbank/**` — 15 routes (new)
- `src/app/api/admin/questions/review/route.ts` — hardened legacy surface
- `scripts/verify-qbank-admin.ts`, `scripts/promote-admin.ts` (new)
- `tests/unit/qbank-admin-auth.test.ts`,
  `tests/unit/qbank-registry-resolution.test.ts` (new)
- `tests/unit/exam-config.test.ts`, `tests/unit/exam-config-engine.test.ts`
  — version-agnostic registry expectations
- `src/lib/exam/profiles/*.ts` — 1.2.0 re-versioning

## Status

Complete. The administration layer is the foundation for the Prompt 10
question-bank build-out, whose content pipeline (validator → import →
editorial approval → bank assignment) runs entirely through this surface.
