# UGC NET original bank — validation report

Generated: 2026-12-13T05:36:49.249Z

## Validation pipeline

1. `bun scripts/validate-ugc-bank.ts` — structural validation of all 20 units and
   615 authored questions: schema, code ranges, distributions (difficulty floors,
   answer-letter spread, topics, subtopics, question types, cognitive skills,
   presentation types), duplicate normalisation, and the PYQ-claim guard.
2. Independent verification objects executed by the harness: math expressions,
   SQL over in-memory SQLite, DFA simulations, graph algorithms, Boolean truth
   tables, and authored JavaScript/Python programs (CLI only).
3. Import through `scripts/import-ugc-bank.ts` (stages to review; answer keys
   and verification data recorded server-side).
4. Editorial approval through `scripts/publish-ugc-bank.ts`: verification
   evidence re-run per question, approval stamped via the audited workflow
   engine.
5. Bank unification: every UGC question belongs to `ugc-net-original` (audited
   `bank.unify` event); the GATE profiles draw UGC practice content through the
   shared-pool model until GATE-authored banks exist.

## Checks

  PASS  the ugc-net-original bank exists and is active
  PASS  P1-U01: 34 published questions (>= 5 required for full papers)
  PASS  P1-U01: all 34 published questions are in the ugc-net-original bank
  PASS  P1-U01: difficulty floors hold (10 easy / 18 medium / 6 hard of 34)
  PASS  P1-U01: all four answer letters are used as keys
  PASS  P1-U02: 35 published questions (>= 5 required for full papers)
  PASS  P1-U02: all 35 published questions are in the ugc-net-original bank
  PASS  P1-U02: difficulty floors hold (9 easy / 18 medium / 8 hard of 35)
  PASS  P1-U02: all four answer letters are used as keys
  PASS  P1-U03: 40 published questions (>= 5 required for full papers)
  PASS  P1-U03: all 40 published questions are in the ugc-net-original bank
  PASS  P1-U03: difficulty floors hold (10 easy / 21 medium / 9 hard of 40)
  PASS  P1-U03: all four answer letters are used as keys
  PASS  P1-U04: 38 published questions (>= 5 required for full papers)
  PASS  P1-U04: all 38 published questions are in the ugc-net-original bank
  PASS  P1-U04: difficulty floors hold (11 easy / 20 medium / 7 hard of 38)
  PASS  P1-U04: all four answer letters are used as keys
  PASS  P1-U05: 40 published questions (>= 5 required for full papers)
  PASS  P1-U05: all 40 published questions are in the ugc-net-original bank
  PASS  P1-U05: difficulty floors hold (14 easy / 17 medium / 9 hard of 40)
  PASS  P1-U05: all four answer letters are used as keys
  PASS  P1-U06: 37 published questions (>= 5 required for full papers)
  PASS  P1-U06: all 37 published questions are in the ugc-net-original bank
  PASS  P1-U06: difficulty floors hold (11 easy / 17 medium / 9 hard of 37)
  PASS  P1-U06: all four answer letters are used as keys
  PASS  P1-U07: 40 published questions (>= 5 required for full papers)
  PASS  P1-U07: all 40 published questions are in the ugc-net-original bank
  PASS  P1-U07: difficulty floors hold (13 easy / 18 medium / 9 hard of 40)
  PASS  P1-U07: all four answer letters are used as keys
  PASS  P1-U08: 40 published questions (>= 5 required for full papers)
  PASS  P1-U08: all 40 published questions are in the ugc-net-original bank
  PASS  P1-U08: difficulty floors hold (14 easy / 18 medium / 8 hard of 40)
  PASS  P1-U08: all four answer letters are used as keys
  PASS  P1-U09: 40 published questions (>= 5 required for full papers)
  PASS  P1-U09: all 40 published questions are in the ugc-net-original bank
  PASS  P1-U09: difficulty floors hold (13 easy / 19 medium / 8 hard of 40)
  PASS  P1-U09: all four answer letters are used as keys
  PASS  P1-U10: 40 published questions (>= 5 required for full papers)
  PASS  P1-U10: all 40 published questions are in the ugc-net-original bank
  PASS  P1-U10: difficulty floors hold (11 easy / 21 medium / 8 hard of 40)
  PASS  P1-U10: all four answer letters are used as keys
  PASS  P2-U01: 38 published questions (>= 10 required for full papers)
  PASS  P2-U01: all 38 published questions are in the ugc-net-original bank
  PASS  P2-U01: difficulty floors hold (10 easy / 19 medium / 9 hard of 38)
  PASS  P2-U01: all four answer letters are used as keys
  PASS  P2-U02: 36 published questions (>= 10 required for full papers)
  PASS  P2-U02: all 36 published questions are in the ugc-net-original bank
  PASS  P2-U02: difficulty floors hold (10 easy / 17 medium / 9 hard of 36)
  PASS  P2-U02: all four answer letters are used as keys
  PASS  P2-U03: 39 published questions (>= 10 required for full papers)
  PASS  P2-U03: all 39 published questions are in the ugc-net-original bank
  PASS  P2-U03: difficulty floors hold (12 easy / 18 medium / 9 hard of 39)
  PASS  P2-U03: all four answer letters are used as keys
  PASS  P2-U04: 36 published questions (>= 10 required for full papers)
  PASS  P2-U04: all 36 published questions are in the ugc-net-original bank
  PASS  P2-U04: difficulty floors hold (11 easy / 16 medium / 9 hard of 36)
  PASS  P2-U04: all four answer letters are used as keys
  PASS  P2-U05: 35 published questions (>= 10 required for full papers)
  PASS  P2-U05: all 35 published questions are in the ugc-net-original bank
  PASS  P2-U05: difficulty floors hold (8 easy / 19 medium / 8 hard of 35)
  PASS  P2-U05: all four answer letters are used as keys
  PASS  P2-U06: 38 published questions (>= 10 required for full papers)
  PASS  P2-U06: all 38 published questions are in the ugc-net-original bank
  PASS  P2-U06: difficulty floors hold (12 easy / 18 medium / 8 hard of 38)
  PASS  P2-U06: all four answer letters are used as keys
  PASS  P2-U07: 35 published questions (>= 10 required for full papers)
  PASS  P2-U07: all 35 published questions are in the ugc-net-original bank
  PASS  P2-U07: difficulty floors hold (11 easy / 18 medium / 6 hard of 35)
  PASS  P2-U07: all four answer letters are used as keys
  PASS  P2-U08: 37 published questions (>= 10 required for full papers)
  PASS  P2-U08: all 37 published questions are in the ugc-net-original bank
  PASS  P2-U08: difficulty floors hold (8 easy / 22 medium / 7 hard of 37)
  PASS  P2-U08: all four answer letters are used as keys
  PASS  P2-U09: 38 published questions (>= 10 required for full papers)
  PASS  P2-U09: all 38 published questions are in the ugc-net-original bank
  PASS  P2-U09: difficulty floors hold (13 easy / 18 medium / 7 hard of 38)
  PASS  P2-U09: all four answer letters are used as keys
  PASS  P2-U10: 39 published questions (>= 10 required for full papers)
  PASS  P2-U10: all 39 published questions are in the ugc-net-original bank
  PASS  P2-U10: difficulty floors hold (11 easy / 21 medium / 7 hard of 39)
  PASS  P2-U10: all four answer letters are used as keys
  PASS  the database holds 764 published questions — 615 authored bank + 149 pre-existing preserved
  PASS  all 149 pre-existing questions are preserved (never deleted, never reclassified)
  PASS  the authored bank contains 615 questions
  PASS  every authored question is published, verified and editorially stamped
  PASS  all 170 computed questions carry expert_verified evidence
  PASS  every authored question is classified practice (no fabricated previous-year claims)
  PASS  no authored question is flagged as a previous-year question
  PASS  every approval carries review notes
  PASS  no duplicate fingerprints among 672 keyed questions
  PASS  UGC-NET-DEC-2026: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026: assembles 150 questions
  PASS  UGC-NET-DEC-2026: assembles 300 marks
  PASS  UGC-NET-DEC-2026-P1: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1: assembles 50 questions
  PASS  UGC-NET-DEC-2026-P1: assembles 100 marks
  PASS  UGC-NET-DEC-2026-P2-CS: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-CS: assembles 100 questions
  PASS  UGC-NET-DEC-2026-P2-CS: assembles 200 marks
  PASS  UGC-NET-DEC-2026-P1-U01: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U01: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U01: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U02: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U02: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U02: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U03: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U03: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U03: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U04: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U04: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U04: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U05: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U05: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U05: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U06: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U06: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U06: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U07: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U07: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U07: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U08: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U08: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U08: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U09: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U09: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U09: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P1-U10: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P1-U10: assembles 5 questions
  PASS  UGC-NET-DEC-2026-P1-U10: assembles 10 marks
  PASS  UGC-NET-DEC-2026-P2-U01: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U01: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U01: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U02: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U02: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U02: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U03: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U03: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U03: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U04: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U04: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U04: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U05: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U05: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U05: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U06: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U06: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U06: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U07: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U07: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U07: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U08: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U08: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U08: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U09: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U09: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U09: assembles 20 marks
  PASS  UGC-NET-DEC-2026-P2-U10: profile-scoped pool marks the profile available
  PASS  UGC-NET-DEC-2026-P2-U10: assembles 10 questions
  PASS  UGC-NET-DEC-2026-P2-U10: assembles 20 marks
  PASS  all 53 preserved legacy PYQ rows carry complete provenance (year, session, official answer-key reference)
  PASS  zero PYQ claims among the 615 authored questions (all classified practice)
  PASS  no exam-paper rows are fabricated (0 present); PYQ papers enter only with provenance

## Result

162 passed, 0 failed.
