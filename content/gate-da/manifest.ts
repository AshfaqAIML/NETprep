import type { GateDaSection } from './types'

/**
 * Coverage plan for the CS Prep GATE-DA original practice bank (Prompt 12).
 *
 * The areas follow the official GATE 2027 Data Science and Artificial
 * Intelligence syllabus structure exactly (seven subject sections; the paper
 * has no separate Engineering Mathematics component). `targetCount` is the
 * number of original questions authored in this bank for the area — a
 * planning target, never a claim about official GATE content. The
 * GATE-DA-2027 profile needs 10 GA + 55 DA subject questions to assemble;
 * the subject areas deliberately keep a buffer above the paper's draw so
 * availability stays green while later batches are reviewed.
 *
 * General Aptitude is NOT authored in this bank: GATE GA is a common
 * section shared across papers (rule GC-07), and the profile draws its 10
 * GA questions from the `gate-general-aptitude` bank authored under
 * Prompt 11 (20 rows, MCQ only).
 *
 * Editorial mapping: the importer creates (idempotently) a dedicated
 * editorial subject "Data Science & Artificial Intelligence" whose seven
 * units mirror the official syllabus sections, then resolves each
 * question's `topic` under its area's unit, so bank questions keep the
 * Subject > Unit > Topic hierarchy study views already render.
 */

export interface GateDaBankArea {
  /** Area code used in question codes, e.g. GDA-PS-001. */
  code: string
  name: string
  gateSection: GateDaSection
  /** 'I' = general/aptitude pool, 'II' = subject pool (engine classification). */
  paper: 'I' | 'II'
  subject: string
  /** Editorial unit name (an official DA syllabus section). */
  unit: string
  /** Official syllabus section id from the taxonomy register (doc 14 §5). */
  syllabusSectionId: string
  /** Original questions authored in this bank for the area. */
  targetCount: number
  /** Topic areas the batches must cover. */
  coverage: string[]
  filePrefix: string
}

export const GATE_DA_BANK_AREAS: readonly GateDaBankArea[] = [
  {
    code: 'PS',
    name: 'Probability and Statistics',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Probability and Statistics',
    syllabusSectionId: 'GATE-DA-S01',
    targetCount: 16,
    coverage: [
      'counting: permutations and combinations',
      'probability axioms, sample space, events',
      'independent and mutually exclusive events',
      'marginal, conditional and joint probability',
      "Bayes' theorem",
      'conditional expectation and variance',
      'mean, median, mode, standard deviation',
      'correlation and covariance',
      'discrete random variables and PMFs: uniform, Bernoulli, binomial, Poisson',
      'continuous random variables and PDFs: uniform, exponential, normal, t, chi-squared',
      'CDF and conditional PDF',
      'central limit theorem',
      'confidence intervals',
      'z-test, t-test and chi-squared test',
    ],
    filePrefix: 'ps',
  },
  {
    code: 'LA',
    name: 'Linear Algebra',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Linear Algebra',
    syllabusSectionId: 'GATE-DA-S02',
    targetCount: 14,
    coverage: [
      'vector spaces and subspaces',
      'linear dependence and independence',
      'special matrices: projection, orthogonal, idempotent, partition',
      'quadratic forms',
      'systems of linear equations and Gaussian elimination',
      'eigenvalues and eigenvectors',
      'determinant',
      'rank and nullity',
      'projections',
      'LU decomposition',
      'singular value decomposition',
    ],
    filePrefix: 'la',
  },
  {
    code: 'CO',
    name: 'Calculus and Optimization',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Calculus and Optimization',
    syllabusSectionId: 'GATE-DA-S03',
    targetCount: 10,
    coverage: [
      'functions of a single variable',
      'limits and continuity',
      'differentiability',
      'Taylor series',
      'maxima and minima',
      'optimization involving a single variable',
    ],
    filePrefix: 'co',
  },
  {
    code: 'PDA',
    name: 'Programming, Data Structures and Algorithms',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Programming, Data Structures and Algorithms',
    syllabusSectionId: 'GATE-DA-S04',
    targetCount: 16,
    coverage: [
      'programming in Python',
      'stacks, queues, linked lists',
      'trees and hash tables',
      'binary search trees',
      'linear search and binary search',
      'selection sort, bubble sort, insertion sort',
      'divide and conquer: mergesort, quicksort',
      'introduction to graph theory',
      'graph traversals: BFS and DFS',
      'shortest path algorithms',
    ],
    filePrefix: 'pda',
  },
  {
    code: 'DBW',
    name: 'Database Management and Warehousing',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Database Management and Warehousing',
    syllabusSectionId: 'GATE-DA-S05',
    targetCount: 12,
    coverage: [
      'ER model',
      'relational model: relational algebra and tuple calculus',
      'SQL',
      'integrity constraints',
      'normal forms',
      'file organization and indexing',
      'data types',
      'data transformation: normalization, discretization, sampling, compression',
      'data warehouse modelling: multidimensional schemas',
      'concept hierarchies',
      'measures: categorization and computations',
    ],
    filePrefix: 'dbw',
  },
  {
    code: 'ML',
    name: 'Machine Learning',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Machine Learning',
    syllabusSectionId: 'GATE-DA-S06',
    targetCount: 16,
    coverage: [
      'simple and multiple linear regression',
      'ridge regression and regularization',
      'logistic regression',
      'k-nearest neighbour',
      'naive Bayes classifier',
      'linear discriminant analysis',
      'support vector machine',
      'decision trees',
      'bias-variance trade-off',
      'cross-validation: leave-one-out and k-folds',
      'data leakage and overfitting',
      'evaluation metrics',
      'multi-layer perceptron and feed-forward neural networks',
      'k-means and k-medoid clustering',
      'hierarchical clustering: single and complete linkage',
      'dimensionality reduction: principal component analysis',
    ],
    filePrefix: 'ml',
  },
  {
    code: 'AI',
    name: 'Artificial Intelligence',
    gateSection: 'data-science-ai',
    paper: 'II',
    subject: 'Data Science & Artificial Intelligence',
    unit: 'Artificial Intelligence',
    syllabusSectionId: 'GATE-DA-S07',
    targetCount: 14,
    coverage: [
      'uninformed search: BFS, DFS, uniform-cost',
      'informed search: heuristics, A*',
      'adversarial search: minimax, alpha-beta pruning',
      'propositional logic',
      'predicate logic',
      'conditional independence representation',
      'exact inference through variable elimination',
      'approximate inference through sampling',
    ],
    filePrefix: 'ai',
  },
] as const

export const GATE_DA_BANK_BY_AREA: ReadonlyMap<string, GateDaBankArea> = new Map(
  GATE_DA_BANK_AREAS.map((area) => [area.code, area]),
)

export function gateDaBankArea(code: string): GateDaBankArea {
  const area = GATE_DA_BANK_BY_AREA.get(code)
  if (!area) throw new Error(`Unknown GATE-DA bank area: ${code}`)
  return area
}

/**
 * Minimum tag coverage for areas whose syllabus explicitly demands a skill a
 * plain text MCQ would not exercise. Tags are authored per question and the
 * validator enforces these floors before import.
 */
export const GATE_DA_BANK_REQUIRED_TAGS: Record<
  string,
  Array<{ tag: string; min: number }>
> = {
  PS: [
    { tag: 'probability', min: 6 },
    { tag: 'calculation', min: 8 },
    { tag: 'distribution', min: 4 },
    { tag: 'statistics', min: 3 },
  ],
  LA: [
    { tag: 'calculation', min: 8 },
    { tag: 'matrix', min: 5 },
    { tag: 'eigenvalue', min: 3 },
  ],
  CO: [
    { tag: 'calculation', min: 6 },
    { tag: 'derivative', min: 3 },
    { tag: 'optimization', min: 3 },
  ],
  PDA: [
    { tag: 'code', min: 6 },
    { tag: 'sorting', min: 3 },
    { tag: 'tree', min: 2 },
    { tag: 'graph', min: 3 },
    { tag: 'complexity', min: 2 },
  ],
  DBW: [
    { tag: 'sql', min: 3 },
    { tag: 'normalization', min: 2 },
    { tag: 'warehousing', min: 2 },
  ],
  ML: [
    { tag: 'calculation', min: 6 },
    { tag: 'regression', min: 3 },
    { tag: 'classification', min: 3 },
    { tag: 'clustering', min: 2 },
    { tag: 'neural-network', min: 2 },
    { tag: 'evaluation', min: 2 },
  ],
  AI: [
    { tag: 'search', min: 4 },
    { tag: 'logic', min: 4 },
    { tag: 'inference', min: 3 },
  ],
}

/**
 * Official-section pools the GATE-DA paper draws from (sanity floor). The
 * General Aptitude rows come from the shared Prompt-11 bank; the subject
 * component draws entirely from the data-science pool.
 */
export const GATE_DA_PAPER_REQUIREMENTS = {
  generalAptitude: 10,
  dataScience: 55,
} as const

/** Total authored rows across the seven DA subject areas. */
export const GATE_DA_BANK_TOTAL = GATE_DA_BANK_AREAS.reduce(
  (sum, area) => sum + area.targetCount,
  0,
)

/**
 * Editorial subject hosting the seven DA units. The importer creates it
 * idempotently; the slug matches the engine's gateSection tag value.
 */
export const GATE_DA_EDITORIAL_SUBJECT = {
  slug: 'data-science-ai',
  name: 'Data Science & Artificial Intelligence',
  code: 'DA',
  paper: 'II',
  description:
    'GATE Data Science and Artificial Intelligence (DA) — the seven official syllabus sections of GATE 2027 DA, hosting the CS Prep original practice bank.',
} as const
