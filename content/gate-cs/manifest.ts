import type { GateSection } from './types'

/**
 * Coverage plan for the CS Prep GATE-CS original practice bank (Prompt 11).
 *
 * The areas follow the official GATE 2027 CS & IT syllabus structure:
 * General Aptitude (verbal + numerical), Engineering Mathematics, and the ten
 * subject clusters of the CS & IT syllabus. `targetCount` is the number of
 * original questions authored in this bank for the area — a planning target,
 * never a claim about official GATE content. The GATE-CS-2027 profile needs
 * 10 GA + 10 EM + 45 CS questions to assemble; every area target keeps a
 * deliberate buffer above the paper's draw so availability stays green while
 * later batches are reviewed.
 *
 * Editorial mapping: the importer resolves each question's `topic` under the
 * editorial `unit` below, so bank questions keep the existing Topic/Unit
 * hierarchy that study views already render.
 */

export interface GateBankArea {
  /** Area code used in question codes, e.g. GCS-DL-001. */
  code: string
  name: string
  gateSection: GateSection
  /** 'I' = general/aptitude pool, 'II' = subject pool (engine classification). */
  paper: 'I' | 'II'
  subject: string
  /** Editorial units allowed for the area's topics. */
  units: string[]
  /** Original questions authored in this bank for the area. */
  targetCount: number
  /** Topic areas the batch must cover. */
  coverage: string[]
  filePrefix: string
}

export const GATE_BANK_AREAS: readonly GateBankArea[] = [
  {
    code: 'GA',
    name: 'General Aptitude',
    gateSection: 'general-aptitude',
    paper: 'I',
    subject: 'General Aptitude',
    units: [
      'Communication',
      'Reading Comprehension',
      'Mathematical Reasoning & Aptitude',
      'Logical Reasoning',
      'Data Interpretation',
    ],
    targetCount: 20,
    coverage: [
      'verbal aptitude: grammar, word choice, completion',
      'verbal comprehension of short technical passages',
      'numerical computation and estimation',
      'numerical reasoning: percentages, ratios, mixtures',
      'data interpretation from tables and charts',
      'logical deduction and analytical puzzles',
    ],
    filePrefix: 'ga',
  },
  {
    code: 'EM',
    name: 'Engineering Mathematics',
    gateSection: 'engineering-mathematics',
    paper: 'II',
    subject: 'Engineering Mathematics',
    units: ['Discrete Structures & Optimization'],
    targetCount: 20,
    coverage: [
      'propositional and predicate logic',
      'sets, relations and functions',
      'combinatorics and counting',
      'graph theory basics',
      'linear algebra: matrices, eigenvalues, determinants',
      'calculus: limits, maxima and minima',
      'probability and statistics',
    ],
    filePrefix: 'em',
  },
  {
    code: 'DL',
    name: 'Digital Logic',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Digital Logic'],
    targetCount: 8,
    coverage: [
      'Boolean algebra and minimization',
      'combinational circuits: mux, decoder, adder',
      'sequential circuits: flip-flops, counters',
      'number representation and arithmetic',
    ],
    filePrefix: 'dl',
  },
  {
    code: 'COA',
    name: 'Computer Organization and Architecture',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Computer Organization & Architecture'],
    targetCount: 8,
    coverage: [
      'instruction formats and addressing modes',
      'ALU, datapath and control unit',
      'pipelining and hazards',
      'memory hierarchy and cache organization',
      'I/O organisation',
    ],
    filePrefix: 'coa',
  },
  {
    code: 'PDS',
    name: 'Programming and Data Structures',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Programming & Data Structures'],
    targetCount: 10,
    coverage: [
      'C programming: pointers, arrays, evaluation order',
      'recursion and call stacks',
      'trees: traversals, BST properties, heaps',
      'stacks, queues and linked lists',
    ],
    filePrefix: 'pds',
  },
  {
    code: 'ALG',
    name: 'Algorithms',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Algorithms'],
    targetCount: 10,
    coverage: [
      'asymptotic analysis and recurrences',
      'sorting and searching',
      'divide and conquer',
      'greedy and dynamic programming',
      'graph algorithms',
    ],
    filePrefix: 'alg',
  },
  {
    code: 'TOC',
    name: 'Theory of Computation',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Theory of Computation'],
    targetCount: 8,
    coverage: [
      'finite automata and regular languages',
      'regular expressions and pumping lemma',
      'context-free grammars and pushdown automata',
      'Turing machines and decidability',
    ],
    filePrefix: 'toc',
  },
  {
    code: 'CD',
    name: 'Compiler Design',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Compiler Design'],
    targetCount: 6,
    coverage: [
      'lexical analysis',
      'parsing techniques: LL, LR',
      'syntax-directed translation',
      'intermediate code and basics of optimization',
    ],
    filePrefix: 'cd',
  },
  {
    code: 'OS',
    name: 'Operating Systems',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Operating Systems'],
    targetCount: 10,
    coverage: [
      'processes, threads and CPU scheduling',
      'synchronization and critical sections',
      'deadlocks: detection, avoidance, recovery',
      'memory management and page replacement',
      'file systems and disk scheduling',
    ],
    filePrefix: 'os',
  },
  {
    code: 'DB',
    name: 'Databases',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Database Management Systems'],
    targetCount: 10,
    coverage: [
      'ER model and relational model',
      'SQL: queries, joins, aggregates, constraints',
      'relational algebra',
      'normalization and functional dependencies',
      'transactions, concurrency and recovery',
      'indexing and B-trees',
    ],
    filePrefix: 'db',
  },
  {
    code: 'CN',
    name: 'Computer Networks',
    gateSection: 'computer-science',
    paper: 'II',
    subject: 'Computer Science & Information Technology',
    units: ['Computer Networks'],
    targetCount: 10,
    coverage: [
      'layered architecture, OSI and TCP/IP',
      'IP addressing and subnetting',
      'routing basics',
      'transport layer: UDP, TCP, congestion control',
      'link layer and multiple access',
      'application protocols: DNS, HTTP, SMTP',
    ],
    filePrefix: 'cn',
  },
] as const

export const GATE_BANK_BY_AREA: ReadonlyMap<string, GateBankArea> = new Map(
  GATE_BANK_AREAS.map((area) => [area.code, area]),
)

export function gateBankArea(code: string): GateBankArea {
  const area = GATE_BANK_BY_AREA.get(code)
  if (!area) throw new Error(`Unknown GATE-CS bank area: ${code}`)
  return area
}

/**
 * Minimum tag coverage for areas whose syllabus explicitly demands a skill a
 * plain text MCQ would not exercise. Tags are authored per question and the
 * validator enforces these floors before import.
 */
export const GATE_BANK_REQUIRED_TAGS: Record<
  string,
  Array<{ tag: string; min: number }>
> = {
  GA: [
    { tag: 'verbal', min: 6 },
    { tag: 'numerical', min: 6 },
    { tag: 'calculation', min: 5 },
  ],
  EM: [
    { tag: 'calculation', min: 8 },
    { tag: 'discrete', min: 6 },
    { tag: 'probability', min: 3 },
  ],
  DL: [
    { tag: 'boolean', min: 2 },
    { tag: 'circuit', min: 2 },
    { tag: 'calculation', min: 2 },
  ],
  COA: [
    { tag: 'cache', min: 2 },
    { tag: 'calculation', min: 3 },
  ],
  PDS: [
    { tag: 'code', min: 4 },
    { tag: 'tree', min: 2 },
  ],
  ALG: [
    { tag: 'complexity', min: 3 },
    { tag: 'calculation', min: 4 },
  ],
  TOC: [
    { tag: 'automata', min: 3 },
    { tag: 'dfa', min: 2 },
  ],
  CD: [{ tag: 'parsing', min: 3 }],
  OS: [
    { tag: 'scheduling', min: 2 },
    { tag: 'memory', min: 2 },
    { tag: 'calculation', min: 2 },
  ],
  DB: [
    { tag: 'sql', min: 3 },
    { tag: 'normalization', min: 2 },
    { tag: 'calculation', min: 1 },
  ],
  CN: [
    { tag: 'calculation', min: 4 },
    { tag: 'tcp-ip', min: 2 },
  ],
}

/** Official-section pools the GATE-CS paper draws from (sanity floor). */
export const GATE_CS_PAPER_REQUIREMENTS = {
  generalAptitude: 10,
  engineeringMathematics: 10,
  computerScience: 45,
} as const
