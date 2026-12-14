/**
 * Typed format for the NETPrep GATE-CS original practice bank (Prompt 11).
 *
 * Every question is authored for NETPrep. The bank never claims to reproduce
 * an official GATE paper; GATE historical papers carry reuse restrictions, so
 * this bank is entirely original practice material mapped to the official
 * GATE 2027 CS & IT syllabus structure.
 *
 * `verification` is mandatory for questions whose answer depends on a
 * calculation, executable code, SQL, an automaton, a graph or a Boolean
 * circuit; `scripts/validate-gate-cs-bank.ts` independently re-computes those
 * answers before content can enter the review queue, and the audited approval
 * pipeline re-runs the same evidence at publish time.
 *
 * Official pattern context (GATE 2027, IIT Madras):
 *   General Aptitude       10 questions / 15 marks (5x1 + 5x2, MCQ only)
 *   Engineering Mathematics 13 marks + CS subject component 72 marks
 *                          (marks fixed, counts engine-planned: 10 + 45)
 *   Formats: MCQ (single), MSQ (multiple, exact match, no partial marks),
 *   NAT (numeric answer with configured tolerance). Negative marking applies
 *   to MCQ only (-1/3 for 1-mark, -2/3 for 2-mark).
 */

export type GateResponse = 'single' | 'multiple' | 'numeric'
export type GateDifficulty = 'easy' | 'medium' | 'hard'
export type GateCognitiveSkill =
  | 'remember'
  | 'understand'
  | 'apply'
  | 'analyse'
  | 'evaluate'
  | 'create'
export type GatePresentationType =
  | 'text'
  | 'passage'
  | 'table'
  | 'diagram'
  | 'code'
  | 'mathematical'
  | 'data-interpretation'
export type GateSection =
  | 'general-aptitude'
  | 'engineering-mathematics'
  | 'computer-science'

/**
 * Independent answer verification. Structurally identical to the editorial
 * workflow harness schema (src/lib/qbank/verification.ts); the CLI validator
 * parses authored evidence with that schema so content files and the admin
 * pipeline share one executable contract.
 *
 * math     Evaluate `expression` and compare with `expected`.
 * code     Execute JavaScript or Python and compare stdout with `expectedOutput`.
 * sql      Create `schema` in an in-memory SQLite database, run `query`, and
 *          compare the returned rows with `expectedRows` (order-insensitive).
 * dfa      Validate the transition table and run every acceptance test.
 * graph    Recompute the requested property with an independent implementation.
 * boolean  Evaluate the expression for every assignment in `expectedTruthTable`.
 */
export type GateVerification = {
  note?: string
  /** Optional normalized string that must occur in the correct option. */
  answerMatch?: string
} & (
  | {
      kind: 'math'
      expression: string
      expected: number
      tolerance?: number
    }
  | {
      kind: 'code'
      language: 'javascript' | 'python'
      code: string
      expectedOutput: string
    }
  | {
      kind: 'sql'
      schema: string
      query: string
      expectedRows: Array<Record<string, string | number | null>>
    }
  | {
      kind: 'dfa'
      states: string[]
      alphabet: string[]
      start: string
      accept: string[]
      transitions: Record<string, Record<string, string>>
      tests: Array<{ input: string; accepted: boolean }>
    }
  | {
      kind: 'graph'
      directed?: boolean
      vertices: string[]
      edges: Array<{ from: string; to: string; weight?: number }>
      check:
        | { type: 'mst-weight'; expected: number }
        | { type: 'shortest-path'; from: string; to: string; expected: number }
        | { type: 'connected'; expected: boolean }
        | { type: 'acyclic'; expected: boolean }
        | { type: 'bipartite'; expected: boolean }
    }
  | {
      kind: 'boolean'
      expression: string
      variables: string[]
      expectedTruthTable: Array<{
        assignment: Record<string, boolean>
        value: boolean
      }>
    }
)

export interface GateQuestion {
  /** Stable identifier, e.g. GCS-DL-001. Never reused. */
  code: string
  examName: 'GATE CS'
  /** GATE-CS bank area code driving coverage targets (see manifest.ts). */
  area: string
  /**
   * Official GATE 2027 component the question belongs to. The engine's pool
   * classification uses this tag together with the paper column.
   */
  gateSection: GateSection
  /**
   * Pool classification mirror of the live schema: 'I' = general/aptitude
   * pool, 'II' = subject pool. GATE rows never carry a UGC syllabusUnit.
   */
  paper: 'I' | 'II'
  /** Human-readable subject shown on the row. */
  subject: string
  /** Editorial Unit name the importer resolves in the Topic hierarchy. */
  unit: string
  /** Editorial Topic name; upserted under the unit above. */
  topic: string
  subtopic: string
  responseType: GateResponse
  /** Editorial classification mirrors the live schema (mcq | msq | nat). */
  questionType: 'mcq' | 'msq' | 'nat'
  /** Intended GATE denomination; assembly may re-slot when marks are fixed. */
  marks: 1 | 2
  difficulty: GateDifficulty
  cognitiveSkill: GateCognitiveSkill
  presentationType: GatePresentationType
  passage?: string
  tableMarkdown?: string
  codeSnippet?: string
  imageUrl?: string
  questionText: string
  /** Option letters; empty strings for numeric-answer questions. */
  options: { A: string; B: string; C: string; D: string }
  /** Single-response answer letter (MCQ). */
  correctAnswer?: 'A' | 'B' | 'C' | 'D'
  /** Multiple-response answer letters, sorted; 2 to 4 letters (MSQ). */
  correctOptions?: Array<'A' | 'B' | 'C' | 'D'>
  /** Numeric answer key (NAT). */
  numericAnswer?: number
  numericTolerance?: number
  numericToleranceMode?: 'absolute' | 'relative' | 'none'
  numericPrecision?: number
  explanation: string
  source: 'NETPrep GATE-CS original practice bank'
  sourceType: 'practice'
  sourceUrl?: string
  /** Short statement of how the question and answer were checked. */
  provenance: string
  verification?: GateVerification
  tags: string[]
  learningObjective: string
  /** Editorial batch label, e.g. DL-B1. */
  batch: string
}
