# UGC NET bank — source register

Generated: 2026-12-13T05:36:49.249Z

## Authoring standard

- The bank is **original practice material authored for NETPrep**. Every
  authored question carries `sourceType: 'practice'`, `source: 'NETPrep
  original practice bank'` and a per-question provenance statement.
- The bank never claims to reproduce an official previous-year paper. The
  validator hard-fails any question text or explanation containing
  previous-year claims.
- Questions whose answers depend on a computation carry executable
  verification evidence (math / code / sql / dfa / graph / boolean) that the
  harness re-computes independently; the evidence is tied to the keyed option.

## Previous-year question (PYQ) status

- Preserved legacy PYQ rows: **53**, each carrying complete
  provenance metadata (original exam year, session and official answer-key
  reference) as required by PROMPT 10. These predate the bank expansion and
  are preserved untouched.
- PYQ claims among the 615 authored questions: **0**.
  The authored bank never claims to reproduce an official paper - the
  validator hard-fails such claims, and every authored row is classified
  practice with a per-question provenance statement.
- New PYQ intake: official NTA papers and answer keys are the priority
  sources when rights are cleared; PROMPT 10 forbids reproducing
  copyrighted material without permission and forbids fabricated
  provenance, so the register grows only through the audited intake
  pipeline.
- Intake requirements (enforced by the administration workflow's structural
  gate): original exam year and session, question identifier, subject and
  paper, official answer key reference, explanation, and provenance and
  rights status. Rows claiming PYQ classification without that metadata are
  reported as integrity exceptions by `/api/admin/qbank/sources`.

## Preservation

- The 149 legacy questions that predate the bank expansion are
  preserved untouched (bank assignment only; content unchanged).
- The 615 authored questions passed the full validation pipeline above before
  publication.
