# QUESTION-BANK-GUIDE — Content organization and the bank pipeline

How examination content is structured, verified, imported, published
and maintained. The spec's governing principle: **actual previous-year
questions and newly authored practice material are always distinct,
provenance-tracked records.**

Operators' day-to-day surface (queues, defect reports, disabling) is in
`ADMIN-GUIDE.md`; this guide covers the content system itself.

---

## 1. Hierarchy

```
UGC NET
  Paper I  — General (10 official units)
  Paper II — Computer Science & Applications (10 official units)

GATE CS&IT
  Year → Unit → Topic → Question      (subjectCode CS)

GATE DS&AI
  Year → Unit → Topic → Question      (subjectCode DA)
```

Banks in the database (published, current):

| Bank | Content | Questions |
| --- | --- | --- |
| `ugc-net-original` | UGC NET original practice | 759 |
| `gate-cs-original` | GATE CS&IT original practice | 100 |
| `gate-cs-em-complement` | Engineering-math verification complements | 5 |
| `gate-da-original` | GATE DS&AI original practice | 98 |
| `gate-general-aptitude` | GATE General Aptitude (shared) | 20 |

Total published: **982 questions** — 929 original practice + 53
official PYQ records. These are the real counts; the larger numbers in
the specification (1,000 / 1,500 / 2,000 / 1,500 per bank, 6,000 total)
are **planning targets for the expansion pipeline (§7), not claims
about present content.**

## 2. Collections per examination

Each examination draws on the same governed bank with different
lenses:

- **Official PYQs** — imported from official papers/keys with
  `sourceType: official_pyq` and full session/shift/paper identifiers.
- **Original practice** — authored in-house, `sourceType: original`.
- **Full mock papers** — official-pattern complete papers
  (e.g. `UGC-NET-DEC-2026`, `GATE-CS-2027`, `GATE-DA-2027`) assembled
  from published bank rows.
- **Sectional / unit practice** — per official-unit papers
  (`…-P1-U01…U10`, `…-P2-U01…U10`) with proportional durations.
- **Topic-wise tests and revision sets** — smaller lenses over the same
  rows; the revision workflow (Prompt 16) generates weak-area sets
  from result analytics.

## 3. Provenance — every question carries

| Field | Purpose |
| --- | --- |
| `id` | Permanent identifier |
| `exam` / family | UGC NET / GATE (subjectCode CS or DA) |
| `sourceType` | `official_pyq` or `original` (plus `isPYQ` with year, session, shift, question number, exam date, paper id) |
| `subject`, `syllabusUnit`, topic | Classification into the syllabus taxonomy |
| `difficulty` | Easy / Medium / Hard |
| `questionType` / `responseType` | MCQ / MSQ / NAT |
| correct answer fields | Protected key (`correctAnswer`/`correctOptions`/`numericAnswer` + tolerance/precision) — never delivered before submission |
| `explanation` | Educational explanation, post-submission content |
| `verificationStatus` | `pending` → `verified` / `rejected`, with `verified`, `verifiedAt`, `answerConfidence`, `answerSource`, reviewer and notes |
| rights & source fields | `source`, `sourceUrl`, `sourceReference`, `answerKeyRef` |
| `fingerprint` | Content integrity fingerprint (bank-scoped, response-integrity chain in Prompt 4) |
| `revision` / `status` | Version identifier; `published` rows are allocatable, `archived` rows are historical |

## 4. The pipeline

```bash
# 1. AUTHOR  — content batch lives in a typed module per bank
#    (content/ugc-net/..., content/gate-cs/..., see scripts/validate-*)

# 2. VALIDATE — structural + blueprint contract checks, exact-count
#    assertions, taxonomy mapping; zero-tolerance gates
bun scripts/validate-ugc-bank.ts
bun scripts/validate-gate-cs-bank.ts
bun scripts/validate-gate-da-bank.ts

# 3. IMPORT — bank-scoped inserts, idempotent by fingerprint
bun scripts/import-ugc-bank.ts
bun scripts/import-gate-cs-bank.ts
bun scripts/import-gate-da-bank.ts

# 4. PUBLISH — audited promotion of bank rows to published state
bun scripts/publish-ugc-bank.ts
bun scripts/publish-gate-cs-bank.ts
bun scripts/publish-gate-da-bank.ts

# 5. ASSEMBLE — bind banks to exam profiles and freeze papers
npm run cbt:sync-profiles     # sync profile records
npm run cbt:assign-banks      # bank ↔ profile assignment

# 6. VERIFY — content + assembly gates
npm run exam:verify:cbt       # paper assembly contract
npm run cbt:data:verify       # data-foundation integrity
```

Rules that keep the pipeline honest:

- Validation gates run **before** import; import is fingerprint-idempotent.
- Publication is **audited**; only `published` rows are allocatable.
- Every attempt freezes a **paper snapshot** — bank edits after delivery
  never alter an in-flight or historical examination (and results read
  only their snapshot).
- Exact-count suite assertions are generalized for the multi-bank era
  (Prompt 11) — counts move with the banks, contracts do not.

## 5. Verification workflow

1. New content lands with `verificationStatus: pending`.
2. Reviewers work the **review queue** (admin surface): confirm the
   key, its confidence and source; approve → `verified`, or reject with
   notes → `rejected` (never allocatable).
3. Only verified, published rows are eligible for paper generation —
   availability bars on catalogue cards reflect the verified counts.
4. Candidates can **report a defective question** from the result
   screen; reports triage into flag-attempts / disable-question flows
   (Prompt 16/21) while historical snapshots stay frozen.

## 6. Quality reports

Generated per bank and stored for governance:

- `coverage-report` — syllabus unit/topic coverage of the bank.
- `validation-report` — structural and contract validation output.
- `source-register` / `pyq-register` — provenance register for PYQ
  rows (official paper, session, shift, answer-key reference).
- `bank-verification.json` — machine-readable verification state.

Find them under `docs/cbt/ugc-bank-reports/`, `gate-cs-bank-reports/`,
`gate-da-bank-reports/`.

## 7. Expansion pipeline (Prompt 13)

Controlled growth without diluting the PYQ/practice distinction:

- Author new batches as typed modules with full provenance; run the
  same validate → import → publish chain (no fast lane).
- The expansion pipeline (migration `20261215022106_expansion_generation_pipeline`,
  `scripts/verify-expansion-pipeline.ts`) generates candidate batch
  scaffolds and tracks per-unit shortfalls against the planning
  targets — content still requires human authorship and review before
  publication; the pipeline never fabricates questions.
- Unit shortfall tooling (`scripts/tmp-shortfall.ts`, inspection
  scripts) is developer scaffolding and stays out of production flows.

## 8. Never do

- Never hand-edit `Question` rows on production — fingerprints and
  audit trails exist precisely to catch that; use the disable/review
  surfaces.
- Never mark `isPYQ`/`sourceType` without the official provenance
  fields; the source-register audit is only as honest as its inputs.
- Never repurpose a bank across families; a GATE paper assembling UGC
  rows is a taxonomy violation the gates exist to prevent.
