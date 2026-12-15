# 28 — Advanced Result Analytics and Solution Review (Prompt 16)

**Status:** Complete · **Verified:** 2026-12-15 · **Scope:** result analysis, revision workflow, defect reporting

Prompt 16 (from `CBT NET & GATE.pdf`, pp. 43–45) required the full
examination-result experience: a fixed result summary, a question-by-question
analysis contract, advanced analytics with charts, a revision workflow
(bookmark / report / revise / practice), result immutability, and
privacy-safe comparison rules. This report documents what was added on top of
the existing result screen, the invariants enforced, and the verification.

---

## 1. What was already there (Prompt 8 + earlier)

The result summary already displayed obtained/maximum marks, correct /
incorrect / unattempted counts, negative marks, total time, accuracy and
section-wise scores; the review screen already showed the original question,
the candidate's response, the correct answer, outcome, marks
awarded/deducted, explanation, topic and per-question time, with filters
(all / correct / incorrect / unanswered / marked). The release policy
(`manual` / `scheduled` / `auto`) already gated the result endpoint. Prompt
16 built on that foundation; nothing was rewritten.

## 2. What was added

### 2.1 Frozen source metadata — `CbtAttemptQuestion` / `CbtReviewQuestion`

Newly started attempts freeze `topicId`, `isPYQ` and `pyqYear` into the paper
snapshot at build time, and `buildResult` threads them into every review
row. The review screen now shows:

- **difficulty** and **source** badges on every collapsed question row
  ("easy", "PYQ 2023", "NETPrep original", …), plus a **Reported** badge;
- a Topic / Source · difficulty cell in the expanded card.

Legacy snapshots (started before Prompt 16) simply render without the
source badge (`isPYQ == null`); nothing backfills or recomputes.

### 2.2 Per-attempt analytics — `src/lib/cbt/result-analytics.ts`

Pure rollups over the stored review rows, plus a server assembly that
reuses `getAttemptResult` as its gate (so ownership, submission state and
the release policy are enforced identically to the result itself):

| Rollup | Contract |
| --- | --- |
| **Topic-wise accuracy** | proficiency = (correct + partial/2) / delivered; strength ≥ 70%, weakness ≤ 50%, both requiring ≥ 3 questions (the "engagement gate"); weakest first. |
| **Unit-wise accuracy** | from the stored `units[]` snapshot rows (official syllabus units). |
| **Difficulty-wise performance** | easy → medium → hard (+ unlabelled), with attempt rate and accuracy per band. |
| **Question-type performance** | already on the result (Prompt 8); unchanged. |
| **Section attempt-vs-accuracy** | attempt rate and accuracy are separate measures per section. |
| **Time allocation** | per section and per outcome, average per question, slowest-question share. |
| **Strength/weakness classification** | derived from the topic rollups with the note explaining the rules. |
| **Comparison** | vs the candidate's OWN earlier released attempts of the same exam (exact percent/accuracy deltas), plus historical progress across all released attempts. |

**Privacy rules (hard-coded):** comparisons are self-referential only; the
payload carries an explicit note that NETPrep does not estimate
percentiles, All-India ranks or official cut-offs. No cohort data is used
anywhere in this module — there is nothing to aggregate away.

**Bug the verifier caught before it shipped:** the "previous attempts"
query originally matched the attempt's own row (startedAt is trivially
before submittedAt), so a first attempt appeared as its own predecessor.
The query now excludes the current row by id.

### 2.3 API

| Route | Purpose |
| --- | --- |
| `GET /api/exams/attempts/[id]/analysis` | The analytics bundle; 404 (other user), 409 (not submitted), 423 (release pending) exactly like the result. |
| `POST /api/exams/attempts/[id]/report` | File a defect report (category + optional detail). Validates the question is part of the attempt's frozen paper; upserts per (user, question, attempt); audits `question.defect_reported`. |
| `GET /api/admin/qbank/defect-reports` | Staff list (qbank.read) with status/question filters and bank-row context. |
| `POST /api/admin/qbank/defect-reports/[id]/resolve` | Resolve or dismiss (qbank.review), audited. |

### 2.4 Revision workflow (result screen)

Every expanded review question now has:

- **Bookmark** — the platform-wide bookmark system (`Bookmark`, itemType
  `question`);
- **Add to revision list** — bookmark folder `Revise Later`, which the
  existing Revision view aggregates;
- **Practice similar** — deep link to the Practice view for the question's
  topic (needs the frozen `topicId`);
- **Report defective** — the category dialog from §2.3.

Plus panel-level actions: **Practice "<weakest topic>"** from the
classification card ("restart similar practice sets"), and the existing
"Take again" retake.

### 2.5 Defect reports — model + admin triage

`QuestionDefectReport` (migration `20261215043803_defect_reports` +
`..._defect_report_question_relation`): userId, questionId (relation,
cascade), questionCode, attemptId, profileCode, category, detail, the
delivered-text snapshot, status `open | resolved | dismissed`, resolution,
resolvedBy/resolvedAt. The admin console gains a **"Defect Reports"** tab
(triage list with filters, resolve/dismiss actions, bank-row status badge).

**Immutability:** reports never mutate the frozen attempt, the stored
result or the score — they point editorial attention at the live bank row.
Fixing the question itself goes through the normal question workflow, so
score auditability is preserved.

## 3. Charts (all from stored snapshots / self-history)

1. **Performance over time** — score% and accuracy% line across the
   candidate's released attempts.
2. **Difficulty-wise performance** — accuracy vs attempt-rate bars.
3. **Question attempt distribution** — per-section stacked
   correct / wrong / skipped.
4. **Time allocation** — minutes per section.
5. **Topic proficiency** — horizontal accuracy bars, weakest first,
   traffic-light coloured.

## 4. Verification

```
bun test tests/unit/cbt-result-analytics.test.ts  # 7/7 pure rollups
bun test tests/unit/                              # 406 pass / 0 fail
bun scripts/verify-cbt-result-analytics.ts        # 41/41 end-to-end
bun scripts/verify-cbt-dashboard.ts               # 79/79 (regression)
bun scripts/verify-cbt-flow.ts                    # 82 (regression)
bun scripts/verify-cbt-scoring.ts                 # 182 (regression)
bun scripts/verify-cbt-session.ts                 # 38 (regression)
bun scripts/verify-cbt-interface.ts               # 42 (regression)
bun scripts/verify-cbt-data-foundation.ts         # 77 (snapshot shape safe)
bun scripts/verify-exam-builder.ts                # 75/75 (regression)
bun scripts/verify-expansion-pipeline.ts          # 48/48 (regression)
bun scripts/verify-qbank-admin.ts                 # 42 (regression)
npx tsc --noEmit                                  # src/ clean
npx eslint <changed files>                        # clean
bun run build                                      # compiled; all routes present
```

The end-to-end script covers: the full bundle on a fresh submission;
source-metadata freezing (topicId on 65/65 delivered questions); ownership
(404); a second attempt with exact percent-delta comparison and
chronological progress; defect reports (persist + audit + upsert +
not-in-paper rejection + cross-user rejection + result immutability); and
the managed manual-release gate (analysis withheld with 423, then full
bundle + progress entry after release). All artefacts are cleaned up.

## 5. Not claimed

- **No cohort comparisons at all** — the deployment has no aggregated
  cohort dataset; rather than fabricate one, comparisons are strictly
  self-referential and the UI says so. Percentile / AIR / cut-off
  estimation is explicitly disclaimed.
- Bookmark/revision membership follows the platform-wide bookmark
  convention (including its demo-account storage); per-user scoping of the
  legacy core bookmark store is unchanged by this prompt.
- "Restart similar practice sets" deep-links to topic practice for topics
  that carry a bank topic id; questions without a topic mapping show the
  explanatory toast instead.
