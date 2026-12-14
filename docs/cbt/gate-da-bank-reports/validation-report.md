# GATE DA — Validation Report

Generated: 2026-12-14 · Technical gate: `scripts/validate-gate-da-bank.ts`
· Audited approval: `scripts/publish-gate-da-bank.ts`
· DB verification: `scripts/verify-gate-da-bank.ts` (213/213)

## What the validator enforces before import

1. **Structure** — code pattern `GDA-{area}-NNN`, exam `GATE DA`, official
   section tag `data-science-ai`, paper `II`, official-section unit name,
   marks 1/2, valid difficulty/cognitive-skill/presentation enums,
   questionType↔responseType correspondence, options present for MCQ/MSQ and
   blank for NAT (GATE value-box), MSQ keys sorted and 2–4 letters, NAT keys
   finite with non-negative tolerance and precision 0–12, explanations
   ≥ 80 characters, batch labels matching the area.
2. **Provenance discipline** — no text may claim to be a past examination
   question ("previous year", "past paper", "asked in gate", "official
   question", …). Zero violations.
3. **Executable evidence** — mandatory for every NAT question, every
   calculation/code/sql/graph/circuit/boolean-tagged question and every
   code/mathematical presentation. 73 of 98 rows carry evidence; each is
   re-computed by the shared harness before the row may enter the review
   queue: math 41, code 25 (bun/`python`), sql 3 (in-memory SQLite),
   boolean 3, graph 1. Verified values are tied to the correct option via the
   numeric-value or `answerMatch` rule.
4. **Distributions per area** — ≥ 3 distinct topics, ≥ 4 distinct subtopics,
   ≥ 3 cognitive skills, ≥ 2 presentation types, every difficulty band ≥ 15 %
   of the area, all four answer letters used, none exceeding 50 % of the
   optioned rows, and the manifest tag floors (e.g. PS: probability ≥ 6,
   calculation ≥ 8, distribution ≥ 4, statistics ≥ 3; ML: calculation ≥ 6,
   regression/classification ≥ 3 each, clustering ≥ 2, neural-network ≥ 2,
   evaluation ≥ 2; AI: search ≥ 4, logic ≥ 4, inference ≥ 3).
5. **Uniqueness** — no duplicate codes; no duplicate normalised question
   text within the DA bank **and against the UGC and GATE-CS banks**
   (cross-bank dedupe).
6. **Area totals** — every area must hold exactly its manifest target; the
   bank total must equal 98.

## What the audited pipeline enforces before publication

`verifyStoredQuestion` re-runs the structural validator on each stored row
and re-executes in-process evidence; the workflow engine then records the
approval with operator, timestamp and review note. Authored code snippets
execute only in the CLI validator (HTTP routes never spawn authored
processes); the workflow records code evidence as present-but-skipped — the
same rule as the UGC and GATE-CS pipelines. **98/98 rows approved.**

## Independent-verification incidents (the rule working as designed)

- **Duplicate-after-normalisation options caught**: logic options that
  differed only in symbols stripped by normalisation (¬, →, ∨, minus signs,
  prime marks) were rephrased with distinct prose — e.g. the equivalence
  tautologies became "Equivalence I–IV", the eigenvector distractor names
  its eigenvalue, quantifier options are spelled out in words.
- **Presentation-type honesty enforced at publish time**: the admin
  structural check requires displayed math notation for `mathematical`
  presentation. Ten word-problem rows without displayed formulas were
  reclassified `text`; the remaining mathematical questions now carry
  `$…$` KaTeX fragments (bmatrix, \lim, \frac, \lVert, \bmod, \operatorname,
  \rightarrow, \mid, \wedge) consistent with the GATE-CS bank convention.
- **Tie-rule enforcement**: sql/boolean/graph evidence must bind to the
  correct option through `answerMatch`; every such evidence object now does.
- **Tag floors driving honest coverage**: the `tree` floor forced a batch 3
  (linked list + BST rows) rather than a lowered floor; the `sql` floor was
  set to 3 executable-SQL rows with the algebra-translation row counted
  separately.

## DB verification suite (213 checks) — all green

1. **Bank composition (36)** — 98 rows, all published, all in
   `gate-da-original`, all `data-science-ai`/paper II, no UGC syllabus-unit
   codes, `isPYQ` false, practice source, verified stamps, format mix
   67/14/17, MSQ keys 2–4 letters, NAT rows finite and blank-optioned,
   provenance discipline, per-area manifest totals.
2. **Editorial taxonomy (9)** — subject exists with exactly the seven
   official-section units; every unit hosts its topics.
3. **Evidence re-run (83)** — every in-process evidence object re-verified;
   code evidence recorded CLI-only; answer-key references checked.
4. **Registry and records (7)** — 1.4.0 registered and resolved as current,
   supersedes 1.3.0, bankCodes exactly the GATE-authored pair, published
   record exists, superseded 1.3.0 record preserved.
5. **Pools and availability (7)** — availability green; data-science pool
   holds the 98 DA rows exclusively; shared GA pool ≥ 20; pool keeps the
   MSQ/NAT mix.
6. **Paper purity (11)** — 65 questions / 100 marks; GA 10/15; DA 55/85;
   all 65 delivered rows GATE-authored (55 GDA + 10 GCS-GA); 31
   special-format questions; official negative-marking configuration.
7. **Non-interference (10)** — UGC profile still available with healthy
   unit pools (minimum 34) and a full 150-question paper; no DA-pool row
   carries a UGC syllabus unit; GATE-CS 1.4.0 still available, still
   assembles 65 questions, still pure GCS.

## Regression battery after Prompt 12

`verify-gate-cs-bank` 185/185 · `verify-ugc-bank` 162/162 ·
`verify-cbt-content` complete · `verify-cbt-flow` 82/82 ·
`verify-cbt-interface` 42/42 · `verify-cbt-session` 38/38 ·
`verify-cbt-scoring` 182/182 · `verify-cbt-data-foundation` 77/77 ·
`bun test` 307/307 · `exam:verify` all profiles verified.

Machine-readable summary: `download/gate-da-bank/bank-verification.json`.
