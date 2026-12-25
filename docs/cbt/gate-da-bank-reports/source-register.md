# GATE Data Science & AI Original Practice Bank — Source Register

Generated: 2026-12-14

## Source policy

GATE examination papers and answer keys are published by the administering
institute (GATE 2027: IIT Madras; earlier years: IISc Bengaluru and the
organising IITs) under terms that do not permit verbatim reuse in third-party
products. CS Prep therefore ships **no actual GATE previous-year questions**
in this bank. Every row is original practice material authored for CS Prep,
and the validator enforces the discipline mechanically: any question or
explanation text claiming to be a past examination question ("previous
year", "past paper", "asked in gate", "official question", …) fails
validation, and the DB verification suite re-checks the rule on the stored
rows. Where the prompt asks for a year-wise PYQ collection, the platform
delivers a verified register of the officially available papers
([`pyq-register.md`](./pyq-register.md)) pointing to the official sources —
never reproducing their content.

## Bank identity

| Field | Value |
|---|---|
| Bank code | `gate-da-original` |
| Exam | GATE DA (GATE 2027 Data Science and Artificial Intelligence) |
| Rows | 98 (GDA-PS-001 … GDA-AI-014) |
| sourceType | `practice` (all rows) |
| source | `CS Prep GATE-DA original practice bank` (all rows) |
| isPYQ | `false` (all rows) |
| syllabusVersion | 2027 |
| Provenance | per-question authoring statement on every row |

## Official pattern references (profile configuration, not content)

| Authority | Reference | Used for |
|---|---|---|
| IIT Madras | GATE 2027 Question Paper Pattern — https://gate2027.iitm.ac.in/question_paper_pattern | 65 q / 100 marks / 180 min; GA 10 q / 15 marks; DA subject 55 q / 85 marks (no separate Engineering Mathematics component for the DA group); MCQ/MSQ/NAT rules; negative marking −1/3 and −2/3 |
| IIT Madras | GATE 2027 Examination Papers and Syllabus — https://gate2027.iitm.ac.in/exam_papers_and_syllabus | The seven-section DA syllabus structure (GATE-DA-S01…S07) transcribed in doc 14 §5 |

These references configure the examination profile (GATE-DA-2027 v1.4.0);
no question content is reproduced from them. The General Aptitude rows the
profile draws come from the shared Prompt-11 bank
(`CS Prep GATE-CS original practice bank`, also practice-only, see the
GATE-CS source register).

## Authoring batches

| Batch file | Area | Questions | Codes |
|---|---|---|---|
| content/gate-da/ps-b1.ts | PS — counting, probability, Bayes, descriptive statistics | 8 | GDA-PS-001…008 |
| content/gate-da/ps-b2.ts | PS — distributions, testing, CLT | 8 | GDA-PS-009…016 |
| content/gate-da/la-b1.ts | LA — determinants, eigenvalues, special matrices, rank | 7 | GDA-LA-001…007 |
| content/gate-da/la-b2.ts | LA — SVD, projections, LU, quadratic forms, systems | 7 | GDA-LA-008…014 |
| content/gate-da/co-b1.ts | CO — limits, continuity, derivatives, optimisation | 10 | GDA-CO-001…010 |
| content/gate-da/pda-b1.ts | PDA — Python, stacks, search, sorting, hashing, trees | 7 | GDA-PDA-001…007 |
| content/gate-da/pda-b2.ts | PDA — traversals, shortest path, queues, insertion sort, recursion | 7 | GDA-PDA-008…014 |
| content/gate-da/pda-b3.ts | PDA — linked lists, binary search trees | 2 | GDA-PDA-015…016 |
| content/gate-da/dbw-b1.ts | DBW — ER, algebra, SQL, normal forms, warehousing, transforms | 12 | GDA-DBW-001…012 |
| content/gate-da/ml-b1.ts | ML — regression, classifiers, neural nets, bias-variance | 8 | GDA-ML-001…008 |
| content/gate-da/ml-b2.ts | ML — evaluation, trees, clustering, PCA, sampling, updates | 8 | GDA-ML-009…016 |
| content/gate-da/ai-b1.ts | AI — search, minimax/alpha-beta, propositional/predicate logic | 7 | GDA-AI-001…007 |
| content/gate-da/ai-b2.ts | AI — Bayes nets, exact/approximate inference, heuristics | 7 | GDA-AI-008…014 |

## Verification harness provenance

73 questions carry executable evidence objects authored alongside the
question (math 41, code 25, boolean 3, sql 3, graph 1). Evidence runs in the
CLI validator before import, is re-run by the audited publication pipeline,
and is re-run again by the DB verification suite — so a published answer key
can always be reproduced mechanically. Authored code snippets execute only
in the CLI validator; HTTP routes never spawn authored processes.
