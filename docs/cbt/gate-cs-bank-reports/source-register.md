# GATE CS & IT Original Practice Bank — Source Register

Generated: 2026-12-14

## Source policy

GATE examination papers and answer keys are published by the administering
IIT (GATE 2027: IIT Madras) under terms that do not permit verbatim reuse in
third-party products. CS Prep therefore ships **no actual GATE previous-year
questions** in this bank. Every row is original practice material authored
for CS Prep, and the validator enforces the discipline mechanically: any
question or explanation text claiming to be a past examination question
("previous year", "past paper", "asked in gate", "official question", …)
fails validation, and the DB verification suite re-checks the rule on the
stored rows.

## Bank identity

| Field | Value |
|---|---|
| Bank codes | `gate-general-aptitude` (GA rows), `gate-cs-original` (EM + CS rows) |
| Exam | GATE CS (GATE 2027 Computer Science and Information Technology) |
| Rows | 120 (GCS-GA-001 … GCS-CN-010) |
| sourceType | `practice` (all rows) |
| source | `CS Prep GATE-CS original practice bank` (all rows) |
| isPYQ | `false` (all rows) |
| syllabusVersion | 2027 |
| Provenance | per-question authoring statement on every row |

## Official pattern references (profile configuration, not content)

| Authority | Reference | Used for |
|---|---|---|
| IIT Madras | GATE 2027 Question Paper Pattern — https://gate2027.iitm.ac.in/question_paper_pattern | 65 q / 100 marks / 180 min; GA 10 q / 15 marks; MCQ/MSQ/NAT rules; negative marking −1/3 and −2/3 |
| IIT Madras | GATE 2027 Examination Papers and Syllabus — https://gate2027.iitm.ac.in/exam_papers_and_syllabus | Syllabus area structure (Engineering Mathematics, the ten CS subject clusters, General Aptitude) |

These references configure the examination profile (GATE-CS-2027 v1.4.0);
no question content is reproduced from them.

## Authoring batches

| Batch file | Area | Questions | Codes |
|---|---|---|---|
| content/gate-cs/ga-b1.ts | GA (1-mark style) | 10 | GCS-GA-001…010 |
| content/gate-cs/ga-b2.ts | GA (2-mark style) | 10 | GCS-GA-011…020 |
| content/gate-cs/em-b1.ts | EM (discrete structures) | 10 | GCS-EM-001…010 |
| content/gate-cs/em-b2.ts | EM (algebra, calculus, probability) | 10 | GCS-EM-011…020 |
| content/gate-cs/dl-b1.ts | Digital Logic | 8 | GCS-DL-001…008 |
| content/gate-cs/coa-b1.ts | Computer Organization & Architecture | 8 | GCS-COA-001…008 |
| content/gate-cs/pds-b1.ts | Programming & Data Structures | 10 | GCS-PDS-001…010 |
| content/gate-cs/alg-b1.ts | Algorithms | 10 | GCS-ALG-001…010 |
| content/gate-cs/toc-b1.ts | Theory of Computation | 8 | GCS-TOC-001…008 |
| content/gate-cs/cd-b1.ts | Compiler Design | 6 | GCS-CD-001…006 |
| content/gate-cs/os-b1.ts | Operating Systems | 10 | GCS-OS-001…010 |
| content/gate-cs/db-b1.ts | Databases | 10 | GCS-DB-001…010 |
| content/gate-cs/cn-b1.ts | Computer Networks | 10 | GCS-CN-001…010 |

## Verification harness provenance

63 questions carry executable evidence objects authored alongside the
question (math 38, code 11, boolean 5, sql 3, graph 3, dfa 3). Evidence runs
in the CLI validator before import, is re-run by the audited publication
pipeline, and is re-run again by the DB verification suite — so a published
answer key can always be reproduced mechanically. Authored code snippets
execute only in the CLI validator; HTTP routes never spawn authored
processes.
