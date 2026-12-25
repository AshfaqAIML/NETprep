# 25 — Question-Bank Expansion Pipeline (Controlled Generation)

| | |
|---|---|
| **Document** | CS Prep Unified CBT — Prompt 13 deliverable |
| **Series** | Phase C — Question-bank expansion (Prompt 13) |
| **Implemented on** | 2026-12-15 |
| **Scope** | All supported examinations: UGC NET, GATE CS & IT, GATE DS & AI |

> **Objective (Prompt 13).** Allow administrators to continuously expand the
> question banks without compromising reliability — as a controlled content
> operation inside CS Prep, never a bulk-publish shortcut.

---

## 1. The controlled workflow

A generation batch walks the audited 13-step workflow from the prompt. Every
step is recorded on the `GenerationBatch` row, every candidate on
`GenerationCandidate`:

| Step | Where it lives |
|---|---|
| 1. Select examination | batch `examFamily` / `examName` (UGC_NET \| GATE) |
| 2. Select examination profile | batch `profileCode` (published `ExamProfileRecord`, optional pinning) |
| 3. Select syllabus unit | template `topics[].syllabusUnit` / `gateSection` (doc-14 taxonomy) |
| 4. Select topic and subtopic | template topic + batch `subtopicName` override |
| 5. Define question type | batch `responseType` (MCQ single \| NAT numeric) |
| 6. Define target difficulty | batch `difficulty` (easy \| medium \| hard \| **mixed** ramp) |
| 7. Define number of questions | batch `requestedCount` (1–40, template ceilings apply) |
| 8. Generate or import candidates | engines (§3) — including the PYQ-metadata enrichment field `inspiredByRef` and the **variant** strategy seeded from a published anchor |
| 9. Validate schema | gate 1: `validateQuestionStructure` (the Prompt-9 editorial contract) |
| 10. Independently verify answers | gate 2: the independent solvers (§4) |
| 11. Check similarity and duplicates | gate 3: fingerprint + trigram + within-batch collision + one deterministic reroll |
| 12. Perform expert review | the Expansion tab: per-candidate review with all gate evidence on display |
| 13. Approve and publish | **one candidate at a time** → draft import → harness re-verify → audited `submit-review` → publication happens in the Prompt-9 review queue |

## 2. Separate validation stages (no self-approval)

The prompt's quality-control rule — *"Do not allow a language model to approve
its own answers. Use separate validation stages"* — is enforced structurally:

1. **Content generation** — `engines.ts` stamps a proposed answer.
2. **Independent answer solving** — `solver.ts` re-derives every answer from
   the **rendered question text alone**, through deliberately different
   implementations (regex re-extraction + its own formulas; iterative sums
   where generators use closed forms; 36-outcome enumeration where generators
   use counting identities; a second recursive-descent C interpreter for the
   code family; registry re-lookup for the concept family). The generators
   and the solvers share no code path.
3. **Mechanical verification** — the Prompt-9 harness
   (`runExecutableVerification`) re-computes the stored evidence (`math` kind
   in-process; `code` kind recorded for the CLI validator, per the bank
   convention).
4. **Editorial review** — a human reviews every staged candidate with the
   full gate evidence, similarity score and anchor provenance on screen.
5. **Human approval** — `approveCandidate` imports exactly ONE candidate per
   call; there is no bulk endpoint anywhere in the pipeline. The imported
   row then passes the standard audited draft → review workflow, and the
   final publish action stays in the existing Review Queue.

During development this separation caught four real generator defects before
any content reached a bank: a compound-interest answer stamped as the amount
instead of the interest; a growth-problem off-by-one (`r^n` vs `r^(n-1)`);
and two renderers dispatching on ambiguous value counts (work-rate and
counting templates rendering the wrong tier's stem) plus the C-interpreter
tokeniser missing the assignment operator. All four were found by the
independent solve stage, none by inspection.

## 3. Generation strategies

| Strategy | Templates | Produces |
|---|---|---|
| **numeric** | 10: compound percentage, composite averages, ratio division, simple/compound interest, average speed, work rates, counting/arrangements, elementary probability, AP/GP series, profit-loss chains | MCQ with error-model distractors (additive-instead-of-compound, sign slip, dropped step, order swap, decimal slip, percent slip) or NAT with tolerance; every tier (easy/medium/hard) has its own parameter space |
| **code** | 5: while-loop trace, conditional for-sum, nested-loop counting, digit manipulation, recursion trace | C-style program questions; the answer is computed by the IR interpreter, re-executed by the solver's own parser/interpreter, and the JS translation is stored as CLI evidence |
| **concept** | 3 registries (UGC P1-U01 Teaching Aptitude, UGC P1-U02 Research Aptitude, GATE-CS-S08 Operating System) with 6 curated rows each | canonical-definition MCQs whose three distractors are documented misconceptions with rationale |
| **variant** | re-runs any base template | similar-concept variants seeded from a published anchor (`variant-of:<code>` provenance; parameters constrained to differ) |

**Generated questions are always original practice.** `sourceType` is pinned
to `practice`, `isPYQ` to `false`. The optional PYQ inspiration reference
(`inspiredByRef`) is recorded as `pattern-inspired-by:<ref>` metadata only —
it never claims historical provenance. The structural gate also rejects any
generated content that claims to be a previous-year question.

**Difficulty progression** is supported per batch: `mixed` ramps each
candidate easy → medium → hard cyclically (per-candidate difficulty recorded
on the candidate row).

## 4. Multi-step reasoning and evidence

Numeric templates compose 2–3 chained steps (mark-up → discount → handling
charge; compound probability with complement enumeration), and every
question carries machine-checkable evidence: a `math` expression recomputed
by the harness at generation, at approval and at publish time, or a `code`
program with dual independent execution. Concept rows teach the
misconception rationale in the explanation itself.

## 5. Asynchronous processing, retries, audit

- **Chunked batches**: `processBatchChunk` advances at most 12 candidates per
  call, updating `progress` (0–100) and `stage` on the batch row. The create
  endpoint processes the first chunk synchronously; the UI auto-drives the
  remaining chunks (each a separate idempotent POST), and a manual "Process
  remaining" button recovers interrupted batches.
- **Retryable failures**: a failed candidate keeps its `failStage` and
  `lastError`; retry re-runs all gates with a fresh deterministic seed
  (`…:retry-<attempt>`), recorded on the candidate row.
- **Within-batch collisions** trigger one deterministic reroll
  (`…:reroll-1`) before failing — identical content is never staged twice
  (exact comparison text: stem + code + options).
- **Audit logs**: every batch create/cancel, retry, approval and rejection
  writes an `ExamAuditEvent` row through the existing append-only trail
  (sanitised: no answer material in payloads).

## 6. Reports (Prompt-13 block)

`GET /api/admin/qbank/expansion/report` aggregates:

- totals: batches, generated, **pending review** (staged), **approved**,
  **rejected**, failed, imported questions, published from batches;
- question-type distribution (MCQ vs NAT) and difficulty distribution;
- per-strategy batch counts;
- **duplicate rate** and **verification failure rate** (solve + verify stages)
  plus per-stage failure counts;
- **syllabus gaps**: per bank and official unit/area, published counts against
  the manifest targets (UGC `targetTotal` 40/unit; GATE-CS/DA `targetCount`
  areas) — the exact rows Prompt 13 calls for.

## 7. Surfaces

- API (staff-gated, Prompt-9 permission model):
  `GET/POST /api/admin/qbank/expansion/batches`,
  `GET /batches/[id]`, `POST /batches/[id]/process`, `POST /batches/[id]/cancel`,
  `POST /candidates/[id]/retry | approve | reject`,
  `GET /catalog`, `GET /report`, `GET /anchors?bank=…`.
  Approve requires `qbank.review`; creation/processing requires
  `qbank.author`; all reads require `qbank.read`.
- Admin CMS: the **Expansion** tab — report cards, the 13-step batch form
  (with variant anchoring and PYQ-metadata field), batch list with progress,
  per-candidate gate chips, similarity flags, review dialog and one-at-a-time
  approval.

## 8. Verification (final gates, 2026-12-15)

```
bun scripts/verify-expansion-pipeline.ts # 48/48 end-to-end checks (all strategies, cleanup verified)
bun test tests/unit/                     # 359 pass / 0 fail (73 expansion-specific)
bun scripts/verify-ugc-bank.ts          # 162 passed
bun scripts/verify-gate-cs-bank.ts      # 185 checks passed
bun scripts/verify-gate-da-bank.ts      # 213 checks passed
bun scripts/verify-cbt-content.ts       # complete
bun scripts/verify-cbt-flow.ts          # 82 checks
bun scripts/verify-cbt-interface.ts     # 42 checks
bun scripts/verify-cbt-session.ts       # 38 checks
bun scripts/verify-cbt-scoring.ts       # 182 checks
bun scripts/verify-cbt-data-foundation.ts # 77 checks
bun scripts/verify-qbank-admin.ts       # 42 checks
bun run exam:verify                     # all profiles verified
npx tsc --noEmit                        # clean for src/ (42 baseline script/example errors unchanged)
npx eslint <changed files>              # clean
agent-browser visual pass               # Expansion tab: create → stage → review → approve →
                                        # GB-2026-0001-C01 in review queue; zero page errors
```

## 9. Not claimed

- Concept coverage is seeded with three curated registries (18 rows); the
  registry format is designed for editorial growth, and new registries are
  code-reviewed additions rather than runtime data.
- The code family renders C-style programs (UGC P2-U03 and GATE-CS
  conventions). GATE-DA Python-authored programs remain future work.
- No GATE PYQ content is included or indexed anywhere in the pipeline (the
  `inspiredByRef` field is metadata only).
- The >=100-per-topic planning target from Prompt 12's deferral remains
  deferred; this pipeline is the instrument to close the reported gaps
  incrementally under human review.
