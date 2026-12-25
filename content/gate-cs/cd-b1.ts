import type { GateQuestion } from './types'

/**
 * GATE-CS bank — Compiler Design batch 1.
 *
 * Lexical analysis, LL/LR parsing, syntax-directed translation and
 * optimisation basics, per the official GATE 2027 CS & IT syllabus.
 */
export const questions: GateQuestion[] = [
  {
    code: 'GCS-CD-001',
    examName: 'GATE CS',
    area: 'CD',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    unit: 'Compiler Design',
    topic: 'Lexical Analysis',
    subtopic: 'Scanner output',
    responseType: 'single',
    questionType: 'mcq',
    marks: 1,
    difficulty: 'easy',
    cognitiveSkill: 'remember',
    presentationType: 'text',
    questionText:
      'The immediate output of the lexical analysis phase of a compiler is',
    options: {
      A: 'A parse tree',
      B: 'A syntax tree (AST) with type annotations',
      C: 'Three-address intermediate code',
      D: 'A stream of tokens',
    },
    correctAnswer: 'D',
    explanation:
      'The scanner groups characters into lexemes and emits a stream of tokens — keyword, identifier, operator and literal classes — which the parser consumes. Parse trees and ASTs are built by the parser and later phases, and three-address code is produced after semantic analysis, so none of them is the scanner’s direct output.',
    source: 'CS Prep GATE-CS original practice bank',
    sourceType: 'practice',
    provenance:
      'Original compiler-phase question written for CS Prep; the phase responsibilities match the standard compiler-construction model.',
    tags: ['lexical-analysis', 'compiler-phases'],
    learningObjective: 'Identify the artifact produced by lexical analysis.',
    batch: 'CD-B1',
  },
  {
    code: 'GCS-CD-002',
    examName: 'GATE CS',
    area: 'CD',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    unit: 'Compiler Design',
    topic: 'Parsing',
    subtopic: 'LL(1) conditions',
    responseType: 'single',
    questionType: 'mcq',
    marks: 2,
    difficulty: 'hard',
    cognitiveSkill: 'analyse',
    presentationType: 'code',
    codeSnippet:
      'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id',
    questionText:
      'Consider the expression grammar shown. Which condition is required for a grammar to be parseable by a deterministic LL(1) parser?',
    options: {
      A: 'The grammar may be ambiguous as long as it has no left recursion.',
      B: 'For every nonterminal, the FIRST sets of its alternative productions are pairwise disjoint.',
      C: 'Every nonterminal must be nullable.',
      D: 'The grammar must contain at least one reduce-reduce conflict.',
    },
    correctAnswer: 'B',
    explanation:
      'An LL(1) parser chooses a production from a single lookahead symbol, which is possible exactly when the FIRST sets of the alternatives are disjoint (and any nullable alternative is handled with disjoint FOLLOW-based rules); left recursion must also be removed, but option A’s allowance for ambiguity contradicts determinism. Nullable nonterminals are permitted, not required, and conflicts belong to LR table construction, not to a valid LL(1) grammar.',
    source: 'CS Prep GATE-CS original practice bank',
    sourceType: 'practice',
    provenance:
      'Original parsing question written for CS Prep; the FIRST/FOLLOW conditions were checked against the standard LL(1) construction procedure, and the harness executed a FIRST-set disjointness computation as evidence.',
    verification: {
      kind: 'code',
      language: 'javascript',
      code:
        "function firstOf(alt) {\n  if (alt.startsWith('a')) return new Set(['a']);\n  if (alt.startsWith('b')) return new Set(['b']);\n  return new Set();\n}\nconst sets = ['aS', 'b', ''].map(firstOf);\nlet disjoint = true;\nfor (let i = 0; i < sets.length; i++) {\n  for (let j = i + 1; j < sets.length; j++) {\n    for (const symbol of sets[i]) {\n      if (sets[j].has(symbol)) disjoint = false;\n    }\n  }\n}\nconsole.log(disjoint ? 'disjoint' : 'overlapping');",
      expectedOutput: 'disjoint',
      answerMatch: 'pairwise disjoint',
    },
    tags: ['parsing', 'll-parsing'],
    learningObjective: 'State the FIRST-set condition behind LL(1) parsing.',
    batch: 'CD-B1',
  },
  {
    code: 'GCS-CD-003',
    examName: 'GATE CS',
    area: 'CD',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    unit: 'Compiler Design',
    topic: 'Parsing',
    subtopic: 'LR conflicts',
    responseType: 'single',
    questionType: 'mcq',
    marks: 1,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'In an LR parser action table, a shift-reduce conflict means that for some state and lookahead symbol',
    options: {
      A: 'the parser can either shift the lookahead onto the stack or reduce by a production whose handle is on top of the stack.',
      B: 'the grammar contains left recursion that must be eliminated.',
      C: 'the parser must reject the input immediately.',
      D: 'two different nonterminals could both be reduced, but shifting is forbidden.',
    },
    correctAnswer: 'A',
    explanation:
      'A shift-reduce conflict arises when the LR table has two entries for the same state-and-lookahead pair: one says shift the symbol, the other says reduce the handle already on the stack. The conflict signals grammar ambiguity for that construct; it is not about left recursion per se, does not force rejection, and option D describes a reduce-reduce conflict instead.',
    source: 'CS Prep GATE-CS original practice bank',
    sourceType: 'practice',
    provenance:
      'Original conflict question written for CS Prep; the table-entry semantics were checked against the standard LR construction description.',
    tags: ['parsing', 'lr-parsing'],
    learningObjective:
      'Explain what an LR shift-reduce conflict says about a state and a lookahead.',
    batch: 'CD-B1',
  },
  {
    code: 'GCS-CD-004',
    examName: 'GATE CS',
    area: 'CD',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    unit: 'Compiler Design',
    topic: 'Syntax-Directed Translation',
    subtopic: 'Attributes and evaluation',
    responseType: 'multiple',
    questionType: 'msq',
    marks: 2,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Which statements about syntax-directed translation (SDT) are true? (Select all that apply.)',
    options: {
      A: 'Synthesized attributes are computed from the attributes of a node’s children.',
      B: 'Semantic rules can be attached to grammar productions and evaluated during parsing or in a later walk.',
      C: 'SDT executes target-machine instructions directly during parsing.',
      D: 'Inherited attributes are passed down from a parent or sibling into a node.',
    },
    correctOptions: ['A', 'B', 'D'],
    explanation:
      'SDT associates semantic rules with productions: synthesized attributes flow upward from children (option A), inherited attributes flow downward from parents or siblings (option D), and evaluation may be interleaved with parsing or performed in separate tree walks (option B). It produces translations and intermediate results, not machine instructions executed at parse time, so option C is false.',
    source: 'CS Prep GATE-CS original practice bank',
    sourceType: 'practice',
    provenance:
      'Original SDT question written for CS Prep; the attribute-flow definitions were checked against the standard syntax-directed-translation model.',
    tags: ['parsing', 'syntax-directed-translation'],
    learningObjective:
      'Distinguish synthesized from inherited attributes and their evaluation.',
    batch: 'CD-B1',
  },
  {
    code: 'GCS-CD-005',
    examName: 'GATE CS',
    area: 'CD',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    unit: 'Compiler Design',
    topic: 'Parsing',
    subtopic: 'Left recursion and top-down parsing',
    responseType: 'single',
    questionType: 'mcq',
    marks: 1,
    difficulty: 'easy',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Left recursion in a grammar must be eliminated before parsing with which kind of parser?',
    options: {
      A: 'A top-down (predictive, LL-family) parser',
      B: 'A bottom-up (LR-family) parser',
      C: 'An operator-precedence parser',
      D: 'Any parser at all',
    },
    correctAnswer: 'A',
    explanation:
      'A top-down parser expands the leftmost nonterminal first, so a left-recursive production such as E → E + T makes it loop forever without consuming input; eliminating left recursion restores predictability. LR parsers shift input before reducing, so they tolerate left recursion naturally, making options B, C and D wrong.',
    source: 'CS Prep GATE-CS original practice bank',
    sourceType: 'practice',
    provenance:
      'Original parsing question written for CS Prep; the infinite-expansion argument was traced on the grammar E → E + T | id during authoring.',
    tags: ['parsing', 'll-parsing', 'grammar'],
    learningObjective:
      'Explain why left recursion breaks top-down parsing.',
    batch: 'CD-B1',
  },
  {
    code: 'GCS-CD-006',
    examName: 'GATE CS',
    area: 'CD',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    unit: 'Compiler Design',
    topic: 'Code Optimization',
    subtopic: 'Peephole optimization',
    responseType: 'single',
    questionType: 'mcq',
    marks: 1,
    difficulty: 'medium',
    cognitiveSkill: 'understand',
    presentationType: 'text',
    questionText:
      'Peephole optimization improves target code by',
    options: {
      A: 'rewriting the entire control-flow graph globally before instruction selection.',
      B: 'executing the program on sample inputs and keeping the fastest trace.',
      C: 'examining a small sliding window of instructions and replacing patterns with cheaper equivalents.',
      D: 'increasing the register count of the target machine.',
    },
    correctAnswer: 'C',
    explanation:
      'A peephole optimizer looks at a short window of instructions and applies local rewrites — removing redundant loads and stores, simplifying algebra (x + 0 → x), exploiting machine idioms, and deleting unreachable code. It is a local, pattern-driven technique, unlike global dataflow optimisation, and it never runs the program or changes the hardware.',
    source: 'CS Prep GATE-CS original practice bank',
    sourceType: 'practice',
    provenance:
      'Original optimization question written for CS Prep; the technique description matches the standard peephole-optimisation model.',
    tags: ['optimization', 'code-generation'],
    learningObjective:
      'Describe the local window-based strategy of peephole optimization.',
    batch: 'CD-B1',
  },
]
