# 16 — CBT Data & Question-Bank Foundation (Prompt 4 Implementation Report)

**Status:** implemented and verified · **Scope:** Prompt 4 (Phase B start) against the
approved Phase A architecture (docs 06-11) and blueprints (docs 12-15).
**Constraint honoured:** every change is additive — no existing model, row or
question bank was modified destructively, and no candidate-visible behaviour
changed.

---

## 1. What was built

| Layer | Deliverable |
| --- | --- |
| Database | 2 new Prisma migrations (`0_init` baseline + `1_cbt_data_foundation`), 6 new models, 4 additive columns, 1 additive index |
| Profile persistence | `ExamProfileRecord` store with immutable versioning, SHA-256 canonical checksums, drift detection, `DbExamProfileRegistry` |
| Question infrastructure | Content fingerprints, transaction-safe question repository with append-only revision snapshots, status workflow with soft deletion |
| Interchange | Versioned JSON bank import/export format (schema v1) with per-response-type answer validation, idempotent re-import, dry runs |
| Banks | `QuestionBank` entity, audited idempotent backfill, bank statistics, profile-level pool scoping (`metadata.bankCodes`) |
| Attempt integrity | HMAC-SHA-256 response chain (`responsesHash` + `integrityJson`), verified before every save and submission |
| Audit | `ExamAuditEvent` append-only trail for profiles, banks, questions, attempts, accommodations |
| Accessibility data | `CandidateAccommodation` compensatory-time entitlements |
| Verification | 31 new unit tests, a 67-check database integration script, full regression (82 flow checks) and a production build |

## 2. Logical entities → physical models (the Prompt 4 mapping)

Prompt 4 lists 27 *proposed logical entities* and explicitly says they are
"not mandatory duplicate Prisma models — map them to existing models wherever
possible." The approved architecture (doc 07) already decided most of this
mapping. Final mapping:

| Logical entity (Prompt 4) | Physical model | Notes |
| --- | --- | --- |
| ExamFamily | `family` column values (`UGC_NET`, `GATE`) | not a table (doc 06 §2) |
| ExamProfile | **`ExamProfileRecord`** (new) | one row per `code@version` |
| ExamProfileVersion | **`ExamProfileRecord`** (new) | version column + immutable rows |
| ExamSection | `profileJson.sections` tree | validated by the engine schema |
| SyllabusSubject / Unit / Topic | existing `Subject` / `Unit` / `Topic` | unchanged |
| Question | existing `Question` | extended with `revision`, `bankId` |
| QuestionVersion | **`QuestionRevision`** (new) | append-only snapshots (ADR-16) |
| QuestionOption | embedded `optionA-D` + `correctOptions` | MSQ stores the set as JSON |
| QuestionAsset | embedded `imageUrl`, `tableMarkdown`, `codeSnippet`, `passage` | sufficient for all delivery types today |
| QuestionSource | existing inline source columns + `PYQSource`/`ExamPaper` registries | rights status via `sourceType` + source fields |
| QuestionReview | existing review columns + `QuestionRevision` trail | workflow states in `status` |
| QuestionBank | **`QuestionBank`** (new) | doc 07 §3 |
| QuestionBankEntry | `Question.bankId` FK | one bank per question (no join table, per doc 07) |
| TestBlueprint / TestPaper / TestPaperQuestion | deferred to Prompt 14 (exam builder) | attempts already freeze `paperJson` |
| ExamSession | existing `ExamAttempt` | extended with integrity columns |
| CandidateResponse | `responsesJson` + counters on `ExamAttempt` | ADR-4 rejected a per-response table |
| SessionEvent | `integrityJson` telemetry (ADR-4) | heartbeat gaps, save counts |
| ExamResult | `resultJson` + denormalized counters | ADR-4 |
| ResultSectionBreakdown | `result.sections` inside `resultJson` | ADR-4 revisit at >10⁵ attempts |
| CandidateBookmark | existing `Bookmark` + review flags in responses | unchanged |
| QuestionReport | existing `Report` | unchanged |
| AdminAuditLog | **`ExamAuditEvent`** (new) | doc 07 §5 |

## 3. New schema (migration `1_cbt_data_foundation`)

```text
QuestionBank          code, name, family, subjectCode?, status, sourceType,
                      ownerId?, metadata?, [family,status], [status,subjectCode]
ExamProfileRecord     code+version unique, family, status (draft|published|retired),
                      examYear, session?, effective window, supersedes?,
                      profileJson, checksum, source, [status,effectiveFrom,effectiveTo]
ExamAuditEvent        actorId, actorRole, action, entityType, entityId,
                      payloadJson?, ipHash?, 3 indexes, append-only
CandidateAccommodation userId, profileFamily?, kind, value, grantedById, reason,
                      status, unique(userId, profileFamily, kind)
QuestionRevision      questionId, revision, changeKind, changeSummary, actorId,
                      source, snapshotJson, unique(questionId, revision)
Question              + revision Int @default(1), + bankId? (+ index [bankId,status])
ExamAttempt           + responsesHash?, + integrityJson?, + accommodationApplied?
```

Migration order follows doc 07 §9 (banks → bankId → profile records → audit →
accommodations → attempt integrity columns). The baseline `0_init` captures the
pre-existing schema so production can be marked with
`prisma migrate resolve --applied 0_init`.

## 4. Key behaviour decisions (ADR-16 … ADR-20)

- **ADR-16 — QuestionRevision snapshots.** Prompt 4 requires question revision
  tracking and versioning tests; doc 07 rejects a *second questions table*. The
  resolution is an append-only snapshot table written by the repository on every
  mediated change. The live row stays the single source of truth; snapshots are
  restore points and audit evidence. Snapshots contain answer material and are
  server-side only.
- **ADR-17 — Legacy pool availability.** A profile listing `bankCodes` delivers
  from those banks **plus** `bankId = null` rows. Before the backfill runs, all
  questions live in the null pool, so bank-scoped profiles keep working; after
  `cbt:assign-banks`, banks dominate. Unknown or inactive bank codes contribute
  no rows and surface as availability notes instead of errors.
- **ADR-18 — Profile immutability with checksum verification.** Published and
  retired `ExamProfileRecord` rows are never overwritten. A drifted seed is
  reported (`profile.immutable-drift` audit) and exits non-zero in
  `cbt:sync-profiles`. Reading a row (`recordToProfile`) recomputes the SHA-256
  checksum of the canonical JSON and compares it with the stored column, so an
  out-of-band database edit of `profileJson` fails loudly
  (`CHECKSUM_MISMATCH`) instead of silently governing an exam.
- **ADR-19 — Response-integrity chain.** `hash_n = HMAC(secret,
  attemptId ‖ hash_{n-1} ‖ canonical(responses_n))`. The previous head is kept
  inside `integrityJson`, making the stored pair self-verifying. Rows written
  before the upgrade (`responsesHash = null`) pass verification and are
  backfilled on their next save — existing attempts stay startable and
  submittable. Tampering raises `409 EXAM_INTEGRITY` on save/submit and writes
  an `attempt.integrity-failure` audit event.
- **ADR-20 — NAT string fallback.** `Question.correctAnswer` is NOT NULL, so NAT
  questions store the numeric answer's string form there. This matches the
  engine's existing fallback (`toCandidate`) and keeps the column meaningful
  for every response type.

## 5. Data management operations

| Operation | Where |
| --- | --- |
| Question create (validated, deduped, revision 1) | `createQuestion` |
| Question update (whitelist, re-dedupe, revision +1, answer edits force re-review) | `updateQuestion` |
| Soft delete / restore (`archived` ↔ `review`) | `archiveQuestion` / `restoreQuestion` |
| Duplicate scan | `findContentDuplicates` |
| Import (schema v1, dry-run, idempotent) | `importBankDocument` |
| Export (full answers + provenance, admin-only) | `exportBankDocument` |
| Bank create/update (idempotent), stats, audited bulk assign | `banks.ts` |
| Profile sync (idempotent, drift-checked) | `syncExamProfiles` |
| Profile lifecycle (publish/retire, forward-only) | `setProfileStatus` |

New npm scripts: `db:migrate:deploy`, `db:migrate:status`,
`cbt:sync-profiles`, `cbt:assign-banks`, `cbt:data:verify`.
`db:push` lost its `--accept-data-loss` flag (roadmap 1.1).

Fingerprints: explicit fingerprints (legacy `ugc-bank-<code>`) always win;
otherwise a SHA-256 over normalized content (question text + options +
passage/code/table, punctuation/case-insensitive, Devanagari preserved).

## 6. Server-side answer protection (unchanged, re-verified)

- Delivery keeps using the frozen `paperJson` snapshot sanitization
  (`sanitizePaper` strips `correctAnswer`, `correctOptions`, `numericAnswer`,
  explanation).
- `toSafeQuestion` provides the same stripping for admin previews of new
  repository rows.
- Revision snapshots and exported bank documents contain answers **by design**
  (backup/migration/admin review) and never reach candidate code paths.
- Verified by: "delivered paper never contains answer material" in the
  integration suite, and answer-leak assertions in `verify-cbt-flow.ts`.

## 7. Verification evidence (all executed, not claimed)

| Check | Result |
| --- | --- |
| `bun test tests/unit/` | 131 pass / 0 fail (100 pre-existing + 31 new) |
| `bun scripts/verify-cbt-data-foundation.ts` | **all 67 checks passed** |
| `bun scripts/verify-cbt-flow.ts` | **all 82 checks passed** (full lifecycle incl. the new chain) |
| `bun scripts/verify-exam-profiles.ts` | 1 pre-existing failure (`Paper II English-only`) — reproduced on the unmodified main branch, out of Prompt 4 scope |
| `bun scripts/verify-cbt-content.ts` | unchanged behaviour (content completion is Phase 2 / Prompts 10-12) |
| `bunx tsc --noEmit` | clean for all touched files (pre-existing errors in `examples/`, legacy scripts and `ugc-net-books-module` remain untouched) |
| `bun run lint` | only pre-existing findings (legacy import scripts) |
| `bun run build` | production build succeeds |

Integration suite stages: profile persistence + drift/checksum tamper
detection · question creation + schema rejection · revision history · illegal
transition refusal · soft delete/restore · duplicate content/code refusal ·
interchange import/export round-trip + idempotent re-import + unknown-schema
refusal · bank stats · bankCodes scoping · attempt chain (save → submit,
tamper → `EXAM_INTEGRITY`) · accommodations · audit events · DB-level unique
constraints.

## 8. Deployment runbook (additive upgrade)

```bash
# 1. Baseline production (one-time, no DDL runs — production already matches):
prisma migrate resolve --applied 0_init

# 2. Apply the foundation migration:
bun run db:migrate:deploy          # or: prisma migrate deploy

# 3. Seed the profile registry (idempotent, audited):
bun run cbt:sync-profiles

# 4. Backfill question banks (idempotent, audited; --dry-run previews):
bun run cbt:assign-banks --dry-run
bun run cbt:assign-banks

# 5. Optional integrity secret (falls back to AUTH_SECRET):
#    CBT_INTEGRITY_SECRET=<random-64-hex>
```

Rollback: deployment rollback reverts code; all new columns are nullable and
all new tables unused by old code paths, so interim data is harmless (doc 07
§9.5).

## 9. Explicitly out of scope (kept for later prompts)

- Auth-required mutations and rate limiting on exam endpoints — roadmap 1.5/1.6,
  security hardening (Prompt 19).
- CI workflow — roadmap 1.7 (release engineering, Prompt 24).
- `TestBlueprint` / `TestPaper` entities — exam builder (Prompt 14); attempts
  already freeze their papers via `paperJson`.
- Replacing `ExamCycle` — dormant legacy table, left untouched (doc 07 §2).
- Content completion (unit coverage, GATE DA bank) — Prompts 10-12.
