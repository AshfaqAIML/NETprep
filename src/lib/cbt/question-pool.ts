/**
 * Database adapter for CBT question candidates.
 *
 * The rest of the CBT code works with `CbtQuestionCandidate`, not Prisma rows.
 * This keeps paper selection deterministic and unit-testable while ensuring
 * malformed or incomplete questions never enter a delivered paper.
 */

import { db } from '@/lib/db'
import { ugcUnitByCode } from '../exam/ugc-units'
import { cachedValue, metadataCacheTtlMs, poolCacheKey } from './metadata-cache'
import type {
  NumericToleranceMode,
  QuestionPresentationType,
  ResponseType,
} from '../exam/types'
import type { CbtHindiContent, CbtQuestionCandidate } from './types'

/**
 * Bank codes a profile draws from (`metadata.bankCodes`). When absent the
 * pool is the legacy global bank — exactly the pre-bank behaviour.
 */
export function bankCodesForProfile(
  profile?: { metadata?: Record<string, unknown> } | null,
): string[] | null {
  const raw = profile?.metadata?.bankCodes
  if (!Array.isArray(raw)) return null
  const codes = raw.filter((code): code is string => typeof code === 'string' && code.length > 0)
  return codes.length > 0 ? codes : null
}

const RESPONSE_TYPES = new Set<ResponseType>(['single', 'multiple', 'numeric'])
const PRESENTATION_TYPES = new Set<QuestionPresentationType>([
  'text',
  'passage',
  'table',
  'diagram',
  'code',
  'mathematical',
  'data-interpretation',
])
const DIFFICULTIES = new Set(['easy', 'medium', 'hard'])
const OPTION_IDS = new Set(['A', 'B', 'C', 'D'])

/**
 * Paper I units that are genuinely aptitude-like. GATE General Aptitude must
 * not be filled with teaching-aptitude questions merely because they share the
 * Paper I classification.
 */
export const GENERAL_APTITUDE_UNITS = new Set([
  'Logical Reasoning',
  'Mathematical Reasoning & Aptitude',
  'Data Interpretation',
  'Reading Comprehension',
  'Communication',
])

function normalizeOptionId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const id = value.trim().toUpperCase()
  return OPTION_IDS.has(id) ? id : null
}

function parseCorrectOptions(row: any): string[] | null {
  if (row.correctOptions) {
    try {
      const parsed = JSON.parse(row.correctOptions)
      if (Array.isArray(parsed)) {
        const ids = parsed
          .map(normalizeOptionId)
          .filter((id): id is string => id !== null)
        if (ids.length > 0) return Array.from(new Set(ids)).sort()
      }
    } catch {
      // Fall through to the legacy comma-separated answer key.
    }
  }
  if (row.responseType === 'multiple') {
    const ids = String(row.correctAnswer ?? '')
      .split(',')
      .map(normalizeOptionId)
      .filter((id): id is string => id !== null)
    return ids.length > 0 ? Array.from(new Set(ids)).sort() : null
  }
  return null
}

function inferPresentationType(row: any): QuestionPresentationType {
  if (PRESENTATION_TYPES.has(row.presentationType)) {
    return row.presentationType as QuestionPresentationType
  }
  if (row.imageUrl) return 'diagram'
  if (row.tableMarkdown) return 'table'
  if (row.codeSnippet) return 'code'
  if (row.passage) return 'passage'
  if (typeof row.questionText === 'string' && row.questionText.includes('$')) {
    return 'mathematical'
  }
  return 'text'
}

function asToleranceMode(value: unknown): NumericToleranceMode | null {
  return value === 'absolute' || value === 'relative' || value === 'none'
    ? value
    : null
}

/**
 * Only reviewed Hindi rows are converted. Missing or empty translations return
 * null so the candidate falls back to the authoritative English text. Fields a
 * translator left untouched keep the English value: mathematical notation,
 * code and technical terms are intentionally preserved rather than translated.
 */
function reviewedHindi(row: any): CbtHindiContent | null {
  const translation = Array.isArray(row.translations) ? row.translations[0] : null
  if (!translation) return null
  if (typeof translation.questionText !== 'string' || !translation.questionText.trim()) {
    return null
  }
  return {
    questionText: translation.questionText,
    passage: translation.passage ?? row.passage ?? null,
    codeSnippet: translation.codeSnippet ?? row.codeSnippet ?? null,
    tableMarkdown: translation.tableMarkdown ?? row.tableMarkdown ?? null,
    optionA: translation.optionA ?? row.optionA ?? '',
    optionB: translation.optionB ?? row.optionB ?? '',
    optionC: translation.optionC ?? row.optionC ?? '',
    optionD: translation.optionD ?? row.optionD ?? '',
    explanation: translation.explanation ?? row.explanation ?? null,
  }
}

function toCandidate(row: any): CbtQuestionCandidate | null {
  const responseType: ResponseType = RESPONSE_TYPES.has(row.responseType)
    ? row.responseType
    : 'single'
  const difficulty = DIFFICULTIES.has(row.difficulty) ? row.difficulty : 'medium'
  const correctOptions = parseCorrectOptions({ ...row, responseType })
  const numericAnswerRaw =
    row.numericAnswer ??
    (responseType === 'numeric' ? Number(row.correctAnswer) : null)
  const numericAnswer =
    numericAnswerRaw !== null && Number.isFinite(Number(numericAnswerRaw))
      ? Number(numericAnswerRaw)
      : null

  const options = [row.optionA, row.optionB, row.optionC, row.optionD].map((value) =>
    typeof value === 'string' ? value.trim() : '',
  )
  const hasAllOptions = options.every((value) => value !== '')
  const correctOptionId = normalizeOptionId(row.correctAnswer)

  if (!isDeliverableRow(row)) return null

  const syllabusUnit = ugcUnitByCode(row.syllabusUnit)
  return {
    id: row.id,
    paper: row.paper === 'II' ? 'II' : 'I',
    responseType,
    presentationType: inferPresentationType(row),
    difficulty: difficulty as 'easy' | 'medium' | 'hard',
    topicId: row.topicId ?? null,
    topicName: row.topic?.name ?? null,
    unitName: row.topic?.unit?.name ?? null,
    syllabusUnit: syllabusUnit?.code ?? null,
    syllabusUnitName: syllabusUnit?.name ?? null,
    gateSection: row.gateSection ?? null,
    verified: row.verified === true,
    createdAt:
      row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    questionText: row.questionText ?? '',
    optionA: options[0],
    optionB: options[1],
    optionC: options[2],
    optionD: options[3],
    correctAnswer: String(row.correctAnswer ?? ''),
    explanation: row.explanation ?? '',
    correctOptions,
    numericAnswer,
    numericTolerance:
      row.numericTolerance !== null && row.numericTolerance !== undefined
        ? Number(row.numericTolerance)
        : null,
    numericToleranceMode: asToleranceMode(row.numericToleranceMode),
    numericPrecision:
      row.numericPrecision !== null && row.numericPrecision !== undefined
        ? Number(row.numericPrecision)
        : null,
    passage: row.passage ?? null,
    codeSnippet: row.codeSnippet ?? null,
    tableMarkdown: row.tableMarkdown ?? null,
    imageUrl: row.imageUrl ?? null,
    hindi: reviewedHindi(row),
    questionCode: row.questionCode ?? null,
    revision: typeof row.revision === 'number' ? row.revision : null,
    fingerprint: row.fingerprint ?? null,
    isPYQ: row.isPYQ === true,
    pyqYear: row.pyqYear ?? null,
    pyqPaperId: row.pyqPaperId ?? null,
  }
}

export interface CbtPoolStats {
  paperOneSingle: number
  paperTwoSingle: number
  generalAptitude: number
  engineeringMathematics: number
  computerScience: number
  dataScience: number
  /** Deliverable single-response count keyed by official unit code (P1-U01 …). */
  unitSingleCounts: Record<string, number>
  /**
   * Deliverable question count keyed by the pool names examination profiles
   * declare on their leaf sections (`selection.poolKey`). Mirrors the named
   * fields above so the availability engine can be configuration-driven.
   */
  poolCounts: Record<string, number>
  totalDeliverable: number
}

/**
 * The deliverability gate shared by the full pool loader and the slim
 * statistics loader (Prompt 20). Both paths MUST apply the identical rule
 * set — catalogue availability may never claim questions the allocator
 * would reject, or vice versa — so the predicate exists exactly once.
 */
function isDeliverableRow(row: any): boolean {
  const responseType: ResponseType = RESPONSE_TYPES.has(row.responseType)
    ? row.responseType
    : 'single'
  const correctOptions = parseCorrectOptions({ ...row, responseType })
  const numericAnswerRaw =
    row.numericAnswer ??
    (responseType === 'numeric' ? Number(row.correctAnswer) : null)
  const numericAnswer =
    numericAnswerRaw !== null && Number.isFinite(Number(numericAnswerRaw))
      ? Number(numericAnswerRaw)
      : null
  const options = [row.optionA, row.optionB, row.optionC, row.optionD].map((value) =>
    typeof value === 'string' ? value.trim() : '',
  )
  const hasAllOptions = options.every((value) => value !== '')
  const correctOptionId = normalizeOptionId(row.correctAnswer)
  if (responseType === 'single') return hasAllOptions && correctOptionId !== null
  if (responseType === 'multiple') {
    return hasAllOptions && correctOptions !== null && correctOptions.length > 0
  }
  return numericAnswer !== null
}

const OPTION_IDS_SET = OPTION_IDS

/** The question fields pool statistics depend on (a deliberate subset). */
export type CbtPoolStatFields = Pick<
  CbtQuestionCandidate,
  'paper' | 'responseType' | 'gateSection' | 'unitName' | 'syllabusUnit'
>

function toStatCandidate(row: any): CbtPoolStatFields | null {
  if (!isDeliverableRow(row)) return null
  const responseType: ResponseType = RESPONSE_TYPES.has(row.responseType)
    ? row.responseType
    : 'single'
  const syllabusUnit = ugcUnitByCode(row.syllabusUnit)
  return {
    paper: row.paper === 'II' ? 'II' : 'I',
    responseType,
    gateSection: row.gateSection ?? null,
    unitName: row.topic?.unit?.name ?? null,
    syllabusUnit: syllabusUnit?.code ?? null,
  }
}

const POOL_STAT_SELECT = {
  paper: true,
  responseType: true,
  gateSection: true,
  syllabusUnit: true,
  topicId: true,
  optionA: true,
  optionB: true,
  optionC: true,
  optionD: true,
  correctAnswer: true,
  correctOptions: true,
  numericAnswer: true,
  topic: {
    select: {
      name: true,
      unit: { select: { name: true } },
    },
  },
} as const

export function isEngineeringMathematicsCandidate(question: CbtPoolStatFields): boolean {
  return (
    question.gateSection === 'engineering-mathematics' ||
    question.unitName === 'Discrete Structures & Optimization'
  )
}

export function isDataScienceCandidate(question: CbtPoolStatFields): boolean {
  return question.gateSection === 'data-science-ai'
}

export function isGeneralAptitudeCandidate(question: CbtPoolStatFields): boolean {
  return (
    question.paper === 'I' &&
    question.responseType === 'single' &&
    GENERAL_APTITUDE_UNITS.has(question.unitName ?? '')
  )
}

export function isComputerScienceCandidate(question: CbtPoolStatFields): boolean {
  return (
    question.paper === 'II' &&
    !isEngineeringMathematicsCandidate(question) &&
    !isDataScienceCandidate(question)
  )
}

/**
 * Count deliverable single-response questions per official unit. Questions
 * without a mapped unit are excluded from unit practice availability but still
 * count towards the paper-level totals.
 */
export function computeUnitSingleCounts(
  pool: readonly CbtPoolStatFields[],
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const question of pool) {
    if (question.responseType !== 'single' || !question.syllabusUnit) continue
    counts[question.syllabusUnit] = (counts[question.syllabusUnit] ?? 0) + 1
  }
  return counts
}

export function computePoolStats(pool: readonly CbtPoolStatFields[]): CbtPoolStats {
  return {
    paperOneSingle: pool.filter(
      (question) => question.paper === 'I' && question.responseType === 'single',
    ).length,
    paperTwoSingle: pool.filter(
      (question) => question.paper === 'II' && question.responseType === 'single',
    ).length,
    generalAptitude: pool.filter(isGeneralAptitudeCandidate).length,
    engineeringMathematics: pool.filter(isEngineeringMathematicsCandidate).length,
    computerScience: pool.filter(isComputerScienceCandidate).length,
    dataScience: pool.filter(isDataScienceCandidate).length,
    unitSingleCounts: computeUnitSingleCounts(pool),
    poolCounts: {
      paperOne: pool.filter(
        (question) => question.paper === 'I' && question.responseType === 'single',
      ).length,
      paperTwo: pool.filter(
        (question) => question.paper === 'II' && question.responseType === 'single',
      ).length,
      generalAptitude: pool.filter(isGeneralAptitudeCandidate).length,
      engineeringMathematics: pool.filter(isEngineeringMathematicsCandidate).length,
      computerScience: pool.filter(isComputerScienceCandidate).length,
      dataScience: pool.filter(isDataScienceCandidate).length,
    },
    totalDeliverable: pool.length,
  }
}

// ---------------------------------------------------------------------------
// Prompt 20 — efficient allocation + cached safe metadata
//
// `buildPoolFilter` is the single source of the published-bank predicate so
// the full loader, the slim statistics loader and the metadata cache share
// identical semantics. `poolBankSignature` is the cache-key input: bank
// CODES (stable identifiers), not bank row ids — cache entries survive
// re-imports and stay valid across environments.
// ---------------------------------------------------------------------------

export function poolBankSignature(
  profile?: { metadata?: Record<string, unknown> } | null,
): string {
  return bankCodesForProfile(profile)?.join('|') ?? 'global'
}

interface PoolFilter {
  where: { status: string; AND?: Array<Record<string, unknown>> }
  bankSignature: string
}

async function buildPoolFilter(
  profile?: { metadata?: Record<string, unknown> } | null,
): Promise<PoolFilter> {
  const bankCodes = bankCodesForProfile(profile)
  let bankIds: string[] | null = null
  if (bankCodes) {
    const banks = await db.questionBank.findMany({
      where: { code: { in: bankCodes }, status: 'active' },
      select: { id: true },
    })
    bankIds = banks.map((bank) => bank.id)
  }

  // A profile with bankCodes delivers from those banks. The legacy global
  // pool (bankId = null) stays available to every profile so the backfill is
  // non-breaking; once questions are assigned to banks, the banks dominate.
  // Unknown/inactive bank codes simply contribute no rows — availability
  // rules then report the profile as unavailable instead of crashing.
  const bankFilter = bankIds
    ? { OR: [{ bankId: { in: bankIds } }, { bankId: null }] }
    : undefined

  return {
    where: { status: 'published', ...(bankFilter ? { AND: [bankFilter] } : {}) },
    bankSignature: poolBankSignature(profile),
  }
}

/**
 * Full pool candidates behind the metadata cache (Prompt 20). Paper
 * allocation reads the published bank through this function: under a burst
 * of starts at most ONE full-bank query runs per TTL window, with
 * single-flight collapsing concurrent cold misses.
 */
export async function loadCbtQuestionPoolCached(
  profile?: { metadata?: Record<string, unknown> } | null,
): Promise<CbtQuestionCandidate[]> {
  const bankSignature = poolBankSignature(profile)
  return cachedValue(
    poolCacheKey(bankSignature, 'pool'),
    metadataCacheTtlMs(),
    () => loadCbtQuestionPool(profile),
  )
}

/**
 * Pool statistics behind the metadata cache (Prompt 20). The catalogue loads
 * this per profile render; the slim select fetches ONLY the columns the
 * deliverability gate and the statistics need — no question text, passages,
 * code snippets, tables or translations — and `toStatCandidate` applies the
 * exact same deliverability gate as the full loader, so availability numbers
 * can never diverge from what allocation would actually deliver.
 */
export async function computePoolStatsCached(
  profile?: { metadata?: Record<string, unknown> } | null,
): Promise<CbtPoolStats> {
  const { where, bankSignature } = await buildPoolFilter(profile)
  return cachedValue(
    poolCacheKey(bankSignature, 'pool-stats'),
    metadataCacheTtlMs(),
    async () => {
      const rows = await db.question.findMany({
        where: where as never,
        select: POOL_STAT_SELECT as never,
        orderBy: [{ paper: 'asc' }, { topicId: 'asc' }, { id: 'asc' }],
      })
      const candidates: CbtPoolStatFields[] = []
      for (const row of rows as unknown as any[]) {
        const candidate = toStatCandidate(row)
        if (candidate) candidates.push(candidate)
      }
      return computePoolStats(candidates)
    },
  )
}

export async function loadCbtQuestionPool(
  profile?: { metadata?: Record<string, unknown> } | null,
): Promise<CbtQuestionCandidate[]> {
  const { where } = await buildPoolFilter(profile)

  const rows = await db.question.findMany({
    where,
    include: {
      topic: {
        include: { unit: true },
      },
      // Only reviewed Hindi is delivered; drafts and rejected rows are ignored.
      translations: {
        where: { language: 'hi', status: 'reviewed' },
        take: 1,
        select: {
          questionText: true,
          optionA: true,
          optionB: true,
          optionC: true,
          optionD: true,
          passage: true,
          codeSnippet: true,
          tableMarkdown: true,
          explanation: true,
        },
      },
    },
    orderBy: [{ paper: 'asc' }, { topicId: 'asc' }, { id: 'asc' }],
  })

  const candidates: CbtQuestionCandidate[] = []
  for (const row of rows) {
    const candidate = toCandidate(row)
    if (candidate) candidates.push(candidate)
  }
  return candidates
}

export function poolsForProfile(pool: CbtQuestionCandidate[]) {
  return {
    paperOne: pool.filter(
      (question) => question.paper === 'I' && question.responseType === 'single',
    ),
    paperTwo: pool.filter(
      (question) => question.paper === 'II' && question.responseType === 'single',
    ),
    generalAptitude: pool.filter(isGeneralAptitudeCandidate),
    engineeringMathematics: pool.filter(isEngineeringMathematicsCandidate),
    computerScience: pool.filter(isComputerScienceCandidate),
    dataScience: pool.filter(isDataScienceCandidate),
  }
}
