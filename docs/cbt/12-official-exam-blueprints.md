# 12 — Official Examination Blueprints (Verified Rulebook)

| | |
|---|---|
| **Document** | CS Prep Unified CBT — Official Examination Blueprints |
| **Series** | Phase B — Examination rules verification (Prompt 3) |
| **Status** | Ready for review. No frontend implementation has started. |
| **All rules verified on** | 2026-12-12 |
| **Register** | Every rule in this document carries a rule ID (e.g. `UG-01`) resolved to an official source in [`13-exam-rule-verification-register.md`](./13-exam-rule-verification-register.md) |

> **Independence statement.** CS Prep is an independent examination-preparation platform. CS Prep, this repository and its authors are **not affiliated with, endorsed by, or connected to the National Testing Agency (NTA), the University Grants Commission (UGC), the Indian Institutes of Technology (IITs), or IISc**. All examination rules reproduced below are cited from the authorities' public documents solely to build a faithful practice environment. "UGC NET", "GATE" and related marks belong to their respective authorities.

> **Verification discipline.** Rules below are tagged `VERIFIED` (official source quoted), `PARTIALLY VERIFIED` (official source confirms the substance but not the exact wording/behaviour) or `UNVERIFIED` (official source not found; platform decision — must not be presented to candidates as an official rule). No coaching website was used as the final authority for any rule.

---

## 1. Scope

This document is the **normative rulebook** for the three examination patterns the Unified CBT engine must reproduce:

1. **UGC NET — Paper I (Teaching and Research Aptitude) + Paper II (Computer Science and Applications, subject code 87)** — pattern of the December 2026 examination cycle, profile code `UGC-NET-DEC-2026` (the year-2026 profile, session-qualified; see §6.2).
2. **GATE — Computer Science and Information Technology (CS)** — pattern of GATE 2027, profile code `GATE-CS-2027`.
3. **GATE — Data Science and Artificial Intelligence (DA)** — pattern of GATE 2027, profile code `GATE-DA-2027`.

Section 2–4 give each examination's verified blueprint. Section 5 compares the three. Section 6 defines the year-based (immutable) profile versioning demanded by the brief, including a verified real-world example of a mid-cycle rule change. Section 7 lists, explicitly, everything the authorities do **not** publish, so the engine never presents a platform choice as an official rule.

---

## 2. UGC NET — Paper I + Paper II (Computer Science and Applications)

### 2.1 Authority and conduct — `UG-01`, `UG-02`

- The UGC-NET is conducted by the **National Testing Agency (NTA)** on behalf of the **University Grants Commission (UGC)** to determine eligibility for (i) award of Junior Research Fellowship (JRF) and appointment as Assistant Professor, (ii) appointment as Assistant Professor and admission to Ph.D., and (iii) admission to Ph.D. only. [VERIFIED — U1, Chapter 1.3, bulletin pp. 9–10]
- Mode of examination: **Computer Based Test (CBT) mode only**. [VERIFIED — U1, Chapter 3.1, bulletin p. 17]

### 2.2 Calendar (December 2026 cycle) — `UG-30`, `UG-31`

| Event | Date |
|---|---|
| Online registration | 08 Oct 2026 – 28 Oct 2026 (late window to 31 Oct 2026) |
| Admit card download | 07 December 2026 |
| **Examination dates** | **14, 15, 16, 17, 18 and 21 December 2026** (6 days) |
| Shift timings | "To be Intimated later" (`UG-39`) |

[VERIFIED — U1, "Important Information and Dates at a Glance", bulletin p. 4; Chapter 7 "Schedule of Examination", bulletin pp. 27–28]

> **Verified revision example.** The original bulletin dated 08.10.2026 stated the examination window as "14 December 2026 to 19 December 2026"; the *updated* bulletin (16.10.2026) and the corrigendum notice changed it to "14 December 2026 to 18 December 2026 and 21 December 2026". Two different official documents of the same cycle therefore carry different dates — the concrete case study behind §6. [VERIFIED — U2 vs U1]

### 2.3 Structure of the examination — `UG-03` … `UG-07`

> "The Test paper will consist of two sections, both the sections will consist of objective type, multiple-choice questions. There will be no break between the papers." — Information Bulletin UGC-NET December 2026, Chapter 3.2, p. 17.

| Part | Focus | Questions | Marks |
|---|---|---|---|
| **Paper I** | Teaching/research aptitude: "reasoning ability, reading comprehension, divergent thinking and general awareness" | 50 | 100 |
| **Paper II** | Subject selected by the candidate (here: Computer Science and Applications, code 87) — domain knowledge | 100 | 200 |
| **Total** | Single 3-hour session, all questions compulsory | **150** | **300** |

- Combined duration: **03 hours (180 minutes) without any break**; "All the questions are compulsory." [VERIFIED — U1, Chapter 3.2 pattern table, bulletin p. 17]
- On screen, "Paper I (50 questions) and Paper II (100 questions) are displayed as **two sections of a single test of 180 minutes**. There is **no separate time limit for each paper** and no break between them. The candidate may move between the two sections, and between questions, at any time during the test." [VERIFIED — U1, Annexure IX §2(a), bulletin p. 60]
- Paper II subject and code: **Computer Science and Applications — code 87**. [VERIFIED — U1, Annexure II, bulletin p. 45; U6]

**Engine invariants:** `durationMinutes = 180`, `totalQuestions = 150`, `totalMarks = 300`, per-question marks `= 2`, sections `= [Paper I (50 Q / 100 M), Paper II (100 Q / 200 M)]`, both open for the whole session.

### 2.4 Question format and input constraints — `UG-17`

- Both papers are **single-correct multiple-choice questions**; "the candidate is to select one option as the answer". [VERIFIED — U1, Chapter 3.5 item 1; Annexure IX §2(b), bulletin p. 60]
- "Answers are given only by clicking with the computer mouse. The keyboard, if any, will be disabled for the entire duration of the test. There are no questions requiring an answer to be typed or a number to be entered." — i.e. **no NAT questions and no typed input in the current official pattern**. [VERIFIED — U1, Annexure IX §2(c), bulletin p. 60]

**Engine invariants:** `questionTypes = ['single']`; numeric/typed responses must not be offered; keyboard input disabled in the runner UI.

### 2.5 Marking rules — `UG-09` … `UG-15`

From Chapter 3.5 "Marking Scheme" (bulletin pp. 17–18), all items VERIFIED:

| # | Official rule (quoted/condensed) | Engine behaviour |
|---|---|---|
| 1 | "Each question carries 02 (two) marks." | `marks = 2` per question |
| 2 | "For each correct response, the candidate will get 02 (two) marks." | correct → +2 |
| 3 | "There is no negative marking for incorrect response." | incorrect → 0 (never below 0 per question) |
| 4 | "Questions answered/attempted shall be evaluated irrespective of whether they are marked for review. Questions unanswered/unattempted shall not be evaluated, irrespective of whether they are marked for review." | evaluation depends **only** on saved answer, not on review flag |
| 5 | Multi-correct question (erratum): "If more than one option is found to be correct, then Two marks (+2) will be awarded to only those who have marked **any** of the correct options." (`UG-13`) | single-select question with multiple accepted keys → award if candidate's saved option ∈ accepted set |
| 6 | "If all options are found to be correct, then Two marks (+2) will be awarded to all those who have **attempted** the question." (`UG-14`) | all keys correct → award to attempted |
| 7 | "If none of the options is found correct or a Question is found to be wrong or a Question is dropped, then two marks (+2) will be awarded to only those candidates who have **attempted** the question." (`UG-15`) | dropped question policy = **`award-attempted`** |

> **Conformance finding F-1 (must fix before delivery).** The shipped profile factory `ugcMarking()` in `src/lib/exam/profiles/common.ts:133` sets `droppedQuestion: 'award-all'`. The official rule 3.5(6)(c) requires **`award-attempted`** (+2 only to candidates who attempted the question). Corrected in the JSON templates of this document set (§ Doc 15 §6); the TypeScript profile must be updated after review.

### 2.6 Question navigation and response-status behaviour — `UG-18` … `UG-26`

From Annexure IX "Procedure for Appearing in Computer Based Test (CBT)" (bulletin pp. 60–61), all items VERIFIED unless noted:

**Response statuses (question palette).** The palette on the right of the screen shows the status of each question:

| Palette status | Meaning | Evaluated? |
|---|---|---|
| **Not Visited** | "The candidate has not yet opened the question." | No |
| **Not Answered** | "The candidate has opened the question but has not saved an answer." | No |
| **Answered** | "The candidate has selected an option and saved it." | Yes |
| **Marked for Review** | "The candidate has marked the question for review without saving an answer." | No |
| **Answered and Marked for Review** | "The candidate has saved an answer and also marked the question to look at again." | Yes |

> "Only questions with a saved answer, that is, questions with the status 'Answered' or 'Answered and Marked for Review', will be evaluated." [U1, Annexure IX §4]

**Saving and changing answers.**

- "To save the answer: click 'Save & Next'. … **An answer that has been selected but not saved will not be recorded.**" (`UG-21`)
- "To change a saved answer: go back to the question, click a different option and click 'Save & Next' again. To remove an answer altogether, click 'Clear Response'." (`UG-22`)
- Mark-for-review: clicking "Mark for Review & Next" **with an option selected** saves the answer (status "Answered and Marked for Review" — evaluated); **without an option selected** the status is "Marked for Review" — not evaluated unless an answer is later saved. (`UG-23`)
- "Answers may be changed at any time until the timer reaches zero." (`UG-24`)

**Navigation.**

- Palette click jumps directly to a question and **does not save** the answer to the question currently on screen (`UG-26`).
- "Save & Next" saves and advances; after the last question of a section the first question of the next section is displayed.
- "The two sections (Paper I and Paper II) are shown on the top bar of the screen. Click a section name to view its questions; the section currently being viewed is highlighted. A summary of each section is shown above the Question Palette." (`UG-25`)
- The Question Palette can be collapsed/enlarged (arrow to its left / right of question area).

**Timer and incidents.**

- "The clock is set at the server. … When the timer reaches zero, the test will end automatically; the candidate is not required to submit the test. For a candidate allowed compensatory time under Para 4.2.4, the timer will include the additional time." (`UG-18`)
- Terminal malfunction: candidate is moved to another terminal, lost time is adjusted at the server, saved responses are retained (`UG-19`).

**Engine invariants:** `navigation.allowBackwardNavigation = true`, `allowSectionSwitching = true`, `allowReviewMarking = true`, `allowAnswerChange = true`, `autoSubmitOnExpiry = true`, `sectionLocking = 'none'`, `showQuestionPalette = true`, `showSectionTimer = false` (single shared timer), `questionOrder = fixed`, `optionOrder = fixed`, `calculator = 'none'`.

> **PARTIALLY VERIFIED.** Colour/symbol styling of the five statuses is "shown in the instructions displayed after login" (bulletin, Annexure IX §4) — the *statuses and evaluation semantics* are textual and verified; the exact on-screen colours are not published in the bulletin and are therefore a UI-design choice (see Doc 15, `paletteStatus` fields). CS Prep's palette must reproduce the five-state model exactly, with its own visual encoding.

### 2.7 Languages — `UG-16`

- "The medium of Question Paper shall be in **English & Hindi only**, except language papers." The option is chosen in the application form; "UGC net papers are **Bilingual** and are available in both English and Hindi except for the language papers". [VERIFIED — U1, Chapter 3.4, bulletin p. 17]
- "In case of any ambiguity in translation/construction of a question in the exam, its **English version shall be treated as final** and the decision of NTA shall be final in this regard." [VERIFIED — U1, Chapter 3.4(iv), bulletin p. 17]
- The official Paper II (CS, code 87) syllabus document is published as an "English Only" version [VERIFIED — U5, document title]; the *examination* remains bilingual per Chapter 3.4.

**Engine invariant:** `language = { default: 'en', available: ['en','hi'], bilingual: true, fallback: 'en' }`; English text authoritative in any translation conflict.

### 2.8 Accessibility provisions — `UG-27` … `UG-29`, `UG-36`

From Chapter 4.2 "Provisions relating to Persons with Disability (PwD)/Persons with Benchmark Disability (PwBD)" (bulletin pp. 20–22), VERIFIED:

- **Legal basis:** RPwD Act 2016 (benchmark disability = not less than 40% of a specified disability); O.M. F. No. 34-02/2015-DD-III dated 29 Aug 2018 (benchmark disabilities); O.M. F. No. 29-6/2019-DD-III dated 10 Aug 2022 (persons with <40% disability who have difficulty writing).
- **Scribe eligibility:** benchmark disability with limitation in writing; for blindness, locomotor disability (both arms affected) and cerebral palsy the scribe facility *shall* be given if desired; other benchmark disabilities require a certificate (CMO/Civil Surgeon/Medical Superintendent, Annexure VI proforma); own scribe permitted with qualification one step below the candidate's.
- **Compensatory time:** "not less than **20 minutes per hour** of examination for persons who are allowed use of scribe / reader / lab assistant. All the candidates with benchmark disabilities who are eligible for availing the facility of scribe … may be allowed **additional time of minimum of one hour for examination of 3 hours duration whether they use the facility of scribe or not**. In case the duration of the examination is less than an hour, then the duration of additional time should be allowed on pro-rata basis. Additional time should not be less than 5 minutes and should be in the multiple of 5."
- **Scribe conduct:** "The scribe will help the Candidate in reading the questions and/or keying in the answers as per the directions of the Candidate. A scribe will NEITHER explain the questions NOR suggest any solution to the Candidate." NTA provides the scribe if requested.
- **Paper I content provision:** the official Paper I syllabus requires that "Whenever graphical/pictorial question(s) are set for sighted candidates, a passage followed by equal number of questions and weightage be set for visually impaired candidates." [VERIFIED — U4, NOTE (ii)]

**Engine config:** compensatory time for a 180-minute session = **+60 minutes** (timer shows the extended duration); scribe-mode candidates cannot be simulated, but the practice engine must at minimum support the extended timer and keyboard-free operation (mouse-only answering is already the pattern).

### 2.9 Result and qualification rules — `UG-32` … `UG-34`, `UG-40`

All VERIFIED from U1 (Chapter 1.3(a), bulletin pp. 9–10; Chapter 11.3, bulletin p. 38):

- **Three qualification categories**: Category-1 (JRF + Assistant Professor + Ph.D. admission), Category-2 (Assistant Professor + Ph.D. admission), Category-3 (Ph.D. admission only).
- **Slot rule:** "The number of candidates to be qualified for eligibility for Assistant Professor shall be equal to **6% of the candidates appeared** in NET (in both the papers)".
- **Aggregate thresholds:** appeared in both papers and at least **40%** aggregate (General/EWS) or **35%** (SC/ST/OBC-NCL/PwD-PwBD/Third gender) in both papers taken together; then category-wise cut-offs derived from slot allocation (Step IV).
- **Reporting:** result declared in marks along with Percentile Score; each subject planned in a single shift (percentile per Annexure X); equi-percentile normalization (Annexure XI) if a subject runs in multiple shifts. Percentile is *reported* but not used for qualification.
- **Transparency:** question paper + recorded responses displayed before results (challenge window for provisional answer keys). CS Prep practice reports should mirror this by always exposing the question paper, the candidate's recorded responses and the final key.

### 2.10 Rough work and materials — `UG-38`

Blank rough sheets are provided in the hall, named and returned at the end; swapping sheets is an unfair-means practice. No calculator is offered or required for UGC NET CBT. [VERIFIED — U1, Annexure IX §7, bulletin p. 61]

---

## 3. GATE 2027 — Computer Science and Information Technology (CS)

### 3.1 Authority and conduct — `GC-01`, `GC-02`, `GCS-01`

- GATE is conducted jointly by IISc and the IITs on behalf of the National Coordination Board (NCB), Department of Higher Education, Ministry of Education, Government of India; **GATE 2027 is organized by the Indian Institute of Technology Madras**. [VERIFIED — G10 homepage; G1 brochure cover]
- Mode: **Computer Based Test (CBT)**; language of examination: **English**. [VERIFIED — G1 §4, brochure p. 4; G2]
- Paper code **CS — Computer Science and Information Technology**; GATE 2027 runs **30 test papers**; a candidate may appear in one or two papers per the allowed combinations. [VERIFIED — G1 §7 & Table 3; G2]

### 3.2 Calendar — `GC-21`, `GC-23`

| Event | Date |
|---|---|
| GOAPS application window | 02 Sep 2026 – 05 Oct 2026 (extended to 12 Oct 2026) |
| City allotment notification | 04 January 2027 |
| **Examinations** | **6, 7, 13, 14, 20 and 21 February 2027** |
| Results | 19 March 2027 |
| Official mock tests | Live (CS-1, CS-2, DA links published) |

[VERIFIED — G7 Important Dates page; G9 Mock Test Links page. "Dates are liable to change."]

### 3.3 Structure — `GC-04` … `GC-07`, `GCS-02` … `GCS-04`

From the GATE 2027 Information Brochure §7.3 (brochure p. 23) and the Question Paper Pattern page:

> "Every test paper has **65 questions carrying a total of 100 marks**, out of which **10 questions carrying a total of 15 marks will be on General Aptitude (GA)**, which is intended to test typically language and analytical skills." — G1 §7.3, p. 23.
>
> "In test papers AE, AG, BM, BT, CE, CH, **CS**, EC, EE, ES, IN, ME, MN, MT, NM, PE and PI, the General Aptitude section will carry 15 marks and the remaining 85 marks are devoted to the subject component, **out of which Engineering Mathematics will carry 13 marks**." — G1 §7.3, p. 23.

| Component | Questions | Marks | Notes |
|---|---|---|---|
| General Aptitude (GA) | 10 | 15 | "includes 5 questions carrying 1 mark each and 5 questions carrying 2 marks each" — G1 §7.3.1, p. 23 (`GC-07`) |
| Engineering Mathematics (EM) | *(count not fixed — see §7)* | **13** | Part of the subject component; questions are paper-specific (G2) |
| CS subject core | *(count not fixed — see §7)* | **72** | |
| **Total** | **65** | **100** | Single 3-hour paper |

- Duration: "All test papers of GATE 2027 will be of **three hours** duration (a maximum of four hours in case of candidates availing compensatory time). **After the examination duration has elapsed, the examination will terminate automatically.**" [VERIFIED — G1 §7.1, brochure p. 21] (`GC-04`)
- Entry: occupy seats 40 minutes before; login and read instructions 20 minutes before; **no login after 15 minutes from scheduled start; no early exit**. [VERIFIED — G1 §7.1, brochure p. 21] (`GC-16`)

**Engine invariants:** `durationMinutes = 180`, `totalQuestions = 65`, `totalMarks = 100`; sections: GA (10 Q / 15 M, rules 5×1 + 5×2 single-correct), subject group (55 Q / 85 M) containing EM (13 M, question count `null`) and CS core (72 M, count `null`).

### 3.4 Question formats — `GC-08` … `GC-11`

All VERIFIED from G1 §7.2.1 "Types of Questions" (brochure pp. 21–22):

- **MCQ** — "carries 1 or 2 marks each. Each MCQ will have **choice of four answers, out of which only ONE choice is correct**."
- **MSQ** — "carries 1 or 2 marks each. Each MSQ will have choice of four answers, out of which **ONE or MORE than ONE choice(s) is/are correct**." (Brochure example: prime factors of 96 — full marks only for the exact combination.)
- **NAT** — "the answer is a **signed real number**, which must be entered by the candidate using the **virtual numeric keypad on the monitor** (keyboard of the computer will be disabled). … The answer can be a number such as 10 or -10 (an integer only). The answer may be in decimals as well, for example, 10.1 (one decimal) or 10.01 (two decimals) or -10.001 (three decimals). The stem or main body of the NAT question will **indicate the number of decimal places** that must be specified in the answer."
- Abilities tested: Recall, Comprehension, Application, Analysis and Synthesis (`GC-13`). Questions "may be a mix of a single standalone statement/phrase/data based questions, combination of options, or match the given items type."

### 3.5 Marking and negative marking — `GC-12`, `GC-10`, `GC-11`

From G1 §4 (brochure p. 4) and §7.2.1 (pp. 21–22), VERIFIED:

| Question type | Correct | Incorrect |
|---|---|---|
| MCQ, 1 mark | +1 | **−1/3** |
| MCQ, 2 marks | +2 | **−2/3** |
| MSQ (1 or 2 marks) | full marks only for the exact correct combination | 0 — "NO negative marking for a wrong answer in MSQ. However, there is NO partial mark for choosing partially correct combinations of choices or any single wrong choice." |
| NAT (1 or 2 marks) | +marks for the specified answer | 0 — "NO negative marking … Also, there is NO partial marking in NAT questions." |

"Marking scheme: Questions carry either 1 mark or 2 marks each"; "There is no partial marking for any question." [G1 §4]

**Engine invariants:** negative marking = `fraction-of-question-marks` with exact rationals 1/3 and 2/3 for `single`; `multiple` and `numeric` have `mode: 'none'`, `partialMarking: false`, `requiresExactMatch: true`; NAT rounding is per-question (decimal places stated in the stem).

### 3.6 Calculator and permitted materials — `GC-14`, `GC-15`

- "A **virtual scientific calculator** will be available on the computer screen. Calculators, mobile phones, bluetooth devices, electronic/communication devices, wallets, books, papers, loose sheets, data or handbooks, tables, pen or pencil boxes/pouches, analog/digital/smart watches are **strictly prohibited** in the exam halls…". [VERIFIED — G1 §7, brochure p. 21; G8 FAQ: "all candidates will be provided with a virtual scientific calculator … available on the computer screen", physical calculators not allowed]
- Scribble pads are provided for rough work (one pad at a time; name + registration number on the pad; returned at the end). [VERIFIED — G1 §7, brochure p. 21]

**Engine invariant:** `navigation.calculator = 'virtual'` — the practice runner must expose an on-screen scientific calculator and never allow physical-device assumptions in question design.

### 3.7 Navigation behaviour — `GC-04`, `GC-16`

The IB confirms auto-termination on expiry, late-entry and early-exit rules, and section composition (GA + subject) but does **not** textually document the palette/save/mark-for-review interface (see §7). The official GATE 2027 mock tests (G9) demonstrate: question palette on the right, Save & Next, Mark for Review & Next, Clear Response, per-question 1/2-mark tags and section switching — these behaviours are therefore `PARTIALLY VERIFIED` (official demonstration, not brochure text) and the practice engine should mirror the official mock interface.

### 3.8 Accessibility — `GC-18` … `GC-20`

All VERIFIED from G1 §6.5–6.6 (brochure pp. 16–17), G2 footnote and G8 FAQ:

- **Scribe:** following O.M. F. No. P-13013/75/2023-Policy-DD-III dated **August 01, 2025**, a PwD candidate "in the category of blindness, locomotor disability (both arms only) and cerebral palsy, can request for the facility of scribe upon production of valid disability certificate/UDID card"; other specified disabilities require a certificate of functional limitation to write.
- **Compensatory time:** "Candidates with a scribe can avail the compensatory time of **20 minutes every hour** … Compensatory time of **60 minutes (for the 3 hours exam)** will be provided automatically. … On-spot requests for compensatory time at the examination hall will not be entertained." PwD candidates with functional limitations in writing (including dyslexia or similar learning disabilities), even without a scribe, can request compensatory time during application.
- **Display:** candidates may arrange their own assistive devices; "Candidates will be given an option to view the content on the computer screen in a **magnified font (approximately 1.25x or 1.5x)**."

**Engine config:** compensatory time for 180 minutes = **+60 minutes**; practice UI should offer a large-font (1.25×/1.5×) display mode.

### 3.9 Result rules — `GC-22`

- GATE scorecard validity: **3 years** (from result announcement). [VERIFIED — G10 homepage: "3 years validity"]
- Score normalization across sessions and the scorecard formula are not part of the practice engine's scope (single-candidate practice), but percentile-style feedback should not be invented — see §7.

### 3.10 Syllabus — `GCS-05`, `GCS-07`

- **The GATE 2027 syllabi have been revised** ("The syllabi for the GATE 2027 test papers have been revised. Candidates are advised to check the updated syllabi." — G3; G1 §7). The CS 2027 syllabus therefore **must not** be seeded from pre-2027 topic lists without re-verification against the official 2027 PDF.
- CS 2027 syllabus = **10 sections** (Section 1 Engineering Mathematics; Sections 2–10 core CS) — full topic list in [`14-syllabus-taxonomy.md`](./14-syllabus-taxonomy.md). [VERIFIED — G4]
- GA syllabus (common to all papers) = **4 sections** (Verbal, Quantitative, Analytical, Spatial Aptitude). [VERIFIED — G6]

---

## 4. GATE 2027 — Data Science and Artificial Intelligence (DA)

### 4.1 Identity — `GDA-01`, `GDA-06`

- Paper code **DA — Data Science and Artificial Intelligence**; organized by IIT Madras as part of GATE 2027; CBT, English-only, 3 hours. [VERIFIED — G2; G1 §4]
- DA sits in the pattern group "AR, CY, **DA**, EY, GE, GG, MA, PH, RA, ST, XH, and XL" for which the distribution is **GA 15 marks + Subject Questions 85 marks = 100** — i.e. **no separate Engineering Mathematics component**; all 85 subject marks come from the DA syllabus. [VERIFIED — G2 pattern table; G1 §4 and §7.3, brochure p. 23] (`GDA-02`)
- The DA paper was **introduced in GATE 2024** (first official DA final answer key published by IISc as GATE 2024 organizer). [VERIFIED — G11]

### 4.2 Structure — `GDA-03`

| Component | Questions | Marks |
|---|---|---|
| General Aptitude (GA) | 10 (5 × 1-mark + 5 × 2-mark, `GC-07`) | 15 |
| DA subject (Probability & Statistics, Linear Algebra, Calculus & Optimization, Programming/DS/Algorithms, DBMS & Warehousing, ML, AI) | 55 | 85 |
| **Total** | **65** | **100** |

- Duration 180 minutes, same entry/exit/auto-termination rules as §3.3 (`GC-04`, `GC-16`). [VERIFIED — G2 pattern table: DA row "15 | 85 | — | 100 | 180"]

### 4.3 Formats, marking, calculator, accessibility, results

Identical to GATE CS: MCQ/MSQ/NAT (`GC-08`…`GC-11`); negative marking MCQ-only at −1/3 and −2/3, no partial marking (`GC-12`); virtual scientific calculator (`GC-14`); scribe/compensatory-time provisions incl. +60 minutes for a 3-hour paper (`GC-18`…`GC-20`); scorecard validity 3 years (`GC-22`); official mock test published for DA (`GC-23`). [All VERIFIED — see §3 for citations]

### 4.4 Syllabus — `GDA-04`

DA 2027 syllabus = **7 sections**: (1) Probability and Statistics; (2) Linear Algebra; (3) Calculus and Optimization; (4) Programming, Data Structures and Algorithms; (5) Database Management and Warehousing; (6) Machine Learning; (7) AI. The revised-for-2027 warning (`GC-17`) applies equally to DA. Full topic list in [`14-syllabus-taxonomy.md`](./14-syllabus-taxonomy.md). [VERIFIED — G5]

---

## 5. Cross-examination comparison (all cells from verified rules above)

| Dimension | UGC NET Dec 2026 (P1+P2 CS) | GATE CS 2027 | GATE DA 2027 |
|---|---|---|---|
| Authority | NTA for UGC (`UG-01`) | IIT Madras / IISc+IITs (`GC-01`) | IIT Madras / IISc+IITs (`GC-01`) |
| Mode | CBT (`UG-02`) | CBT (`GC-02`) | CBT (`GC-02`) |
| Duration | 180 min, single session, no break (`UG-06`) | 180 min (`GC-04`) | 180 min (`GC-04`) |
| Questions | 150 (50 + 100) (`UG-03..05`) | 65 (10 GA + 55 subject) (`GC-06`) | 65 (10 GA + 55 subject) (`GC-06`) |
| Total marks | 300 (`UG-07`) | 100 (`GC-06`) | 100 (`GC-06`) |
| Marks/question | 2 each (`UG-09`) | 1 or 2 (`GC-06`) | 1 or 2 (`GC-06`) |
| Formats | Single-correct MCQ only (`UG-17`) | MCQ, MSQ, NAT (`GC-08`) | MCQ, MSQ, NAT (`GC-08`) |
| Negative marking | None (`UG-11`) | MCQ only: −1/3 (1-mark), −2/3 (2-mark) (`GC-12`) | Same (`GC-12`) |
| Partial marking | Not applicable | None, exact MSQ match (`GC-10`) | None (`GC-10`) |
| Calculator | Not provided (`UG-38`) | Virtual scientific, on-screen (`GC-14`) | Virtual scientific, on-screen (`GC-14`) |
| Language | English + Hindi, English authoritative (`UG-16`) | English only (`GC-03`) | English only (`GC-03`) |
| Compensatory time (PwD) | ≥ 20 min/hour ⇒ +60 min for 180 min (`UG-28`) | 20 min/hour ⇒ +60 min for 180 min (`GC-19`) | Same (`GC-19`) |
| Answer input | Mouse only; keyboard disabled (`UG-17`) | Mouse + virtual numeric keypad for NAT (`GC-11`) | Same (`GC-11`) |
| Dropped-question policy | +2 to attempted only (`UG-15`) | **Not published** — platform default `award-all` (§7) | **Not published** — platform default (§7) |

---

## 6. Year-based profiles and independent rule versions

### 6.1 Why profiles must be year-pinned (verified example)

The brief requires that "changing examination patterns do not retroactively alter old tests or results". The December 2026 cycle itself proves the need: between the bulletin of **08.10.2026** and the **updated bulletin of 16.10.2026**, NTA changed the examination dates from "14–19 December 2026" to "14–18 and 21 December 2026" (`UG-30` vs `UG-31`). Any mock test generated while the first bulletin was current must keep displaying the metadata captured at generation time. The same applies to marking rules, structures and syllabi: every attempt stores an immutable reference to the profile version used to build and score it.

### 6.2 Profile identity scheme

- **UGC NET runs two cycles per calendar year** (June and December — both bulletins exist for 2026). A pure year key (`UGCNET-2026`) is therefore ambiguous: the year-based profile code must be **session-qualified**: `UGC-NET-DEC-2026` (and, when authored, `UGC-NET-JUN-2026`). In the brief's shorthand, `UGCNET-2026` maps to `UGC-NET-DEC-2026` — the current, fully verified pattern. [VERIFIED — U1/U3: June 2026 bulletin dated 30.04.2026 and December 2026 bulletins dated 08.10.2026 / 16.10.2026 exist as separate documents]
- GATE runs once a year, so `GATE-CS-2027` and `GATE-DA-2027` are the year-based codes.
- **Immutability contract**: once a profile is `published`, its rules (duration, structure, marking, language, navigation) never change; corrections require a new profile version (`supersedes` → old code) and re-publication. Attempts pin `profileCode + profileVersion` (already enforced by `ExamPaper.profileCode/profileVersion` in `src/lib/exam/types.ts`).
- **Independent rule versions**: rule values (e.g. the −1/3/−2/3 fractions, the +60-minute compensatory time, the five response statuses) are stored as data in the profile and in this rulebook, each carrying its own verification record (Doc 13) — they are not constants in engine code. The engine reads them from the profile; the profile cites its sources; the register records when and how each source was verified.

### 6.3 Versioning lifecycle

```
draft ──publish──▶ published ──(rule change by authority)──▶ retired
                       │ immutable rules, immutable results
                       └── corrections create a NEW profile (v1.1.0 / next session) with supersedes=<old code>
```

Attempts, results and analytics always join on `(profileCode, profileVersion)`. A retired profile stays in the registry so historical attempts remain reproducible and auditable.

### 6.4 Change watchlist (verified at 2026-12-12)

1. **GATE 2027 syllabi were already revised** relative to earlier years (`GC-17`) — all CS/DA question-bank syllabus tags must use the 2027 taxonomy (Doc 14), not pre-2027 lists.
2. UGC NET December 2026: shift timings still "To be Intimated later" (`UG-39`) — calendar metadata, not scoring rules; no profile impact until published.
3. GATE 2027 admit-card date TBA (`GC-21`); "Dates are liable to change."
4. UGC NET future cycles: pattern rules verified here belong to the December 2026 bulletin; the June 2027 bulletin must be verified separately before a `UGC-NET-JUN-2027` profile is authored.

---

## 7. What the authorities do NOT publish (explicit non-rules)

These must never be shown to candidates as official rules; the engine either leaves them configurable or picks a clearly-labelled platform default:

| Item | Status | Consequence |
|---|---|---|
| GATE CS/DA subject component: exact split of 1-mark vs 2-mark questions (EM 13 M / core 72 M / DA 85 M) | **NOT PUBLISHED** — only *marks* are fixed, not counts (`GCS-06`, `GDA-05`) | Engine enforces section marks and the 55-question subject total; the 1/2-mark mix inside a component is blueprint data, not an official rule |
| GATE question palette colours, exact on-screen control set | **PARTIALLY VERIFIED** (official mock tests demonstrate; brochure is silent) | Mirror the official mock interface; do not cite "official colours" |
| GATE dropped/withdrawn question policy | **NOT PUBLISHED** in GATE 2027 documents | Platform default `award-all` — labelled as a CS Prep policy, not an official rule |
| GATE score normalization / scorecard formula | Not published in the brochure section verified | Out of practice-engine scope; do not fabricate "GATE score" outputs |
| UGC NET Paper II unit-wise question distribution | **NOT PUBLISHED** (unlike Paper I's 5-per-module rule, `UG-35`) | Practice blueprints may distribute questions across the 10 units but must label the distribution as a CS Prep choice |
| UGC NET on-screen palette colours/symbols | **NOT PUBLISHED** (bulletin defers to login instructions) | Same approach as GATE: reproduce the five-state model, own visual encoding |
| UGC NET exact shift timings | "To be Intimated later" (`UG-39`) | Calendar metadata only |

---

## 8. Traceability summary

- 60+ individual rule IDs (`UG-*`, `GC-*`, `GCS-*`, `GDA-*`) — full register: [`13-exam-rule-verification-register.md`](./13-exam-rule-verification-register.md)
- Syllabus taxonomy (official unit/section/topic lists + IDs): [`14-syllabus-taxonomy.md`](./14-syllabus-taxonomy.md)
- Profile data dictionary + validated JSON configuration templates: [`15-exam-profile-data-dictionary.md`](./15-exam-profile-data-dictionary.md) and [`profiles/`](./profiles/)
- One conformance finding against the current codebase (`F-1`, §2.5) — correction required in `src/lib/exam/profiles/common.ts` after review; **no source code was modified during this verification task.**
