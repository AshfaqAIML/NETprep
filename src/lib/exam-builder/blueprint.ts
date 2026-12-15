/**
 * Managed examination blueprints (Prompt 14 — advanced examination builder).
 *
 * A blueprint is the admin-authored paper configuration: selection strategy
 * per section, difficulty / question-type / marks distributions, controlled
 * randomization and interface overrides. While an examination is a draft the
 * blueprint stays editable; publishing freezes it (snapshotJson) and every
 * attempt is built from the frozen copy only.
 *
 * The blueprint is deliberately a plain, serializable document: it survives
 * in the database, round-trips through the admin API and can be validated
 * against the question pool without touching the database.
 */

import { z } from 'zod'
import type { Difficulty, ExamFamily, ResponseType } from '../exam/types'

// ---------------------------------------------------------------------------
// Modes
// ---------------------------------------------------------------------------

export const MANAGED_EXAM_MODES = [
  'full_length',
  'sectional',
  'subject',
  'topic',
  'pyq',
  'pyq_full_paper',
  'adaptive',
  'custom',
] as const

export type ManagedExamMode = (typeof MANAGED_EXAM_MODES)[number]

export const MANAGED_EXAM_MODE_LABELS: Record<ManagedExamMode, string> = {
  full_length: 'Full-length official-pattern mock test',
  sectional: 'Sectional examination',
  subject: 'Subject examination',
  topic: 'Topic examination',
  pyq: 'PYQ examination',
  pyq_full_paper: 'Previous-year full paper',
  adaptive: 'Adaptive practice',
  custom: 'Custom examination',
}

/** Modes whose paper is exactly one section. */
const SINGLE_SECTION_MODES: ReadonlySet<ManagedExamMode> = new Set([
  'sectional',
  'subject',
  'topic',
  'pyq_full_paper',
  'adaptive',
])

// ---------------------------------------------------------------------------
// Section sources
// ---------------------------------------------------------------------------

export const SECTION_SOURCE_STRATEGIES = [
  'bank',
  'syllabus_unit',
  'topic',
  'pyq',
  'manual',
  'random',
] as const

export type SectionSourceStrategy = (typeof SECTION_SOURCE_STRATEGIES)[number]

export const SECTION_SOURCE_LABELS: Record<SectionSourceStrategy, string> = {
  bank: 'Existing question banks',
  syllabus_unit: 'Syllabus-based selection',
  topic: 'Topic-based selection',
  pyq: 'PYQ questions',
  manual: 'Hand-picked questions',
  random: 'Randomized selection',
}

// ---------------------------------------------------------------------------
// Blueprint document
// ---------------------------------------------------------------------------

export const BLUEPRINT_SCHEMA_VERSION = 1

export interface MarksSlotSpec {
  responseType: ResponseType
  count: number
  marks: number
}

export interface SectionSourceSpec {
  strategy: SectionSourceStrategy
  /** Question banks to draw from (strategy `bank`, or as an extra filter). */
  bankCodes?: string[]
  /** Official syllabus unit codes (P1-U01 …, GATE-CS-S01 …). */
  syllabusUnits?: string[]
  /** Editorial topic ids (Topic rows). */
  topicIds?: string[]
  paper?: 'I' | 'II' | null
  gateSection?: string | null
  pyqYears?: number[]
  pyqPaperId?: string | null
  /** Explicit question ids (strategy `manual`). */
  questionIds?: string[]
}

export interface SectionSpec {
  id: string
  code: string
  name: string
  count: number
  /** Marks per question when no marks distribution is declared. */
  marksPerQuestion: number
  source: SectionSourceSpec
  /** Exact difficulty counts; null = unconstrained. */
  difficultyMix: { easy: number; medium: number; hard: number } | null
  /** Exact response-type counts; null = unconstrained (all single). */
  typeMix: { single: number; multiple: number; numeric: number } | null
  /** Exact mark slots; overrides marksPerQuestion when declared. */
  marksDistribution: MarksSlotSpec[] | null
  /** Allow the same question to appear again in this paper. Default false. */
  allowDuplicates: boolean
  /** Restrict to editorially verified questions. Default true. */
  requireVerified: boolean
}

export interface BlueprintRandomization {
  /** `seeded` shuffles the picked questions inside every section. */
  questionOrder: 'seeded' | 'fixed'
  /** `seeded` shuffles option order (ids travel with their texts). */
  optionOrder: 'seeded' | 'fixed'
  /** true = a fresh seed per attempt; false = one stable seed for everyone. */
  perAttemptSeed: boolean
  /** Required when perAttemptSeed is false. */
  seed: number | null
}

export interface ExamBlueprint {
  schemaVersion: number
  mode: ManagedExamMode
  /** Published profile supplying marking, navigation and language defaults. */
  baseProfileCode: string
  /** Question banks the whole paper draws from ([] = global pool). */
  bankCodes: string[]
  randomization: BlueprintRandomization
  /** null = inherit the base profile duration. */
  durationMinutes: number | null
  /** `none` disables negative marking on the derived paper. */
  negativeMarking: 'inherit' | 'none'
  /** Extra instructions appended to the base profile instructions. */
  instructions: string[]
  sections: SectionSpec[]
}

// ---------------------------------------------------------------------------
// Zod schemas (admin API input)
// ---------------------------------------------------------------------------

const responseTypeSchema = z.enum(['single', 'multiple', 'numeric'])

const sectionSourceSchema = z.object({
  strategy: z.enum(SECTION_SOURCE_STRATEGIES),
  bankCodes: z.array(z.string().min(1)).optional(),
  syllabusUnits: z.array(z.string().min(1)).optional(),
  topicIds: z.array(z.string().min(1)).optional(),
  paper: z.enum(['I', 'II']).nullable().optional(),
  gateSection: z.string().min(1).nullable().optional(),
  pyqYears: z.array(z.number().int().min(1990).max(2100)).optional(),
  pyqPaperId: z.string().min(1).nullable().optional(),
  questionIds: z.array(z.string().min(1)).optional(),
})

const sectionSpecSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase slug'),
  code: z.string().min(1).max(24),
  name: z.string().min(1).max(120),
  count: z.number().int().min(1).max(200),
  marksPerQuestion: z.number().int().min(1).max(20),
  source: sectionSourceSchema,
  difficultyMix: z
    .object({
      easy: z.number().int().min(0),
      medium: z.number().int().min(0),
      hard: z.number().int().min(0),
    })
    .nullable(),
  typeMix: z
    .object({
      single: z.number().int().min(0),
      multiple: z.number().int().min(0),
      numeric: z.number().int().min(0),
    })
    .nullable(),
  marksDistribution: z
    .array(
      z.object({
        responseType: responseTypeSchema,
        count: z.number().int().min(1),
        marks: z.number().int().min(1).max(20),
      }),
    )
    .nullable(),
  allowDuplicates: z.boolean(),
  requireVerified: z.boolean(),
})

export const examBlueprintSchema = z.object({
  schemaVersion: z.literal(BLUEPRINT_SCHEMA_VERSION),
  mode: z.enum(MANAGED_EXAM_MODES),
  baseProfileCode: z.string().min(1),
  bankCodes: z.array(z.string().min(1)),
  randomization: z.object({
    questionOrder: z.enum(['seeded', 'fixed']),
    optionOrder: z.enum(['seeded', 'fixed']),
    perAttemptSeed: z.boolean(),
    seed: z.number().int().nullable(),
  }),
  durationMinutes: z.number().int().min(5).max(300).nullable(),
  negativeMarking: z.enum(['inherit', 'none']),
  instructions: z.array(z.string().min(1)),
  sections: z.array(sectionSpecSchema).min(1).max(10),
})

// ---------------------------------------------------------------------------
// Slot expansion — the single source of truth shared by the allocator,
// the validator and the requirement report
// ---------------------------------------------------------------------------

export interface SectionSlot {
  responseType: ResponseType
  marks: number
  /** Assigned difficulty, or null when the section is difficulty-unconstrained. */
  difficulty: Difficulty | null
}

/**
 * Interleave difficulty counts evenly across the slot list (round-robin, the
 * same principle as the profile selector's topic balancing) so a constrained
 * section mixes difficulties instead of clustering them.
 */
export function difficultyQueue(
  mix: { easy: number; medium: number; hard: number },
): Difficulty[] {
  const remaining = { easy: mix.easy, medium: mix.medium, hard: mix.hard }
  const queue: Difficulty[] = []
  let left = mix.easy + mix.medium + mix.hard
  while (left > 0) {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      if (remaining[difficulty] > 0) {
        queue.push(difficulty)
        remaining[difficulty] -= 1
        left -= 1
        if (left === 0) break
      }
    }
  }
  return queue
}

/**
 * Expand a section specification into concrete question slots.
 *
 * - `marksDistribution` defines both response types and marks when present;
 *   otherwise the response types come from `typeMix` (default: all single)
 *   and every slot is worth `marksPerQuestion`.
 * - `difficultyMix` (or the adaptive ladder, computed by the caller) assigns
 *   a difficulty to every slot, interleaved across the section.
 */
export function expandSectionSlots(
  spec: SectionSpec,
  adaptiveLadder?: Difficulty[] | null,
): SectionSlot[] {
  const slots: SectionSlot[] = []

  if (spec.marksDistribution && spec.marksDistribution.length > 0) {
    for (const entry of spec.marksDistribution) {
      for (let i = 0; i < entry.count; i += 1) {
        slots.push({ responseType: entry.responseType, marks: entry.marks, difficulty: null })
      }
    }
  } else {
    const mix = spec.typeMix
    if (mix) {
      const entries: Array<[ResponseType, number]> = [
        ['single', mix.single],
        ['multiple', mix.multiple],
        ['numeric', mix.numeric],
      ]
      for (const [responseType, n] of entries) {
        for (let i = 0; i < n; i += 1) {
          slots.push({ responseType, marks: spec.marksPerQuestion, difficulty: null })
        }
      }
    } else {
      for (let i = 0; i < spec.count; i += 1) {
        slots.push({
          responseType: 'single',
          marks: spec.marksPerQuestion,
          difficulty: null,
        })
      }
    }
  }

  const ladder = adaptiveLadder ?? (spec.difficultyMix ? difficultyQueue(spec.difficultyMix) : null)
  if (ladder) {
    for (let index = 0; index < slots.length; index += 1) {
      slots[index] = { ...slots[index], difficulty: ladder[index] ?? null }
    }
  }
  return slots
}

/**
 * Adaptive-practice difficulty ladder (mode `adaptive`): the paper starts at
 * the configured difficulty and ramps one step every third of the paper,
 * clamped at `hard`. Mid-paper per-answer adaptivity would contradict the
 * frozen-paper CBT delivery model, so the mode provisions a difficulty-ladder
 * paper instead — documented in docs/cbt/26-exam-builder.md.
 */
export function adaptiveDifficultyLadder(
  start: Difficulty,
  count: number,
): Difficulty[] {
  const order: Difficulty[] = ['easy', 'medium', 'hard']
  const startIndex = Math.max(0, order.indexOf(start))
  const stepLength = Math.max(1, Math.ceil(count / 3))
  const ladder: Difficulty[] = []
  for (let index = 0; index < count; index += 1) {
    const step = Math.floor(index / stepLength)
    ladder.push(order[Math.min(order.length - 1, startIndex + step)])
  }
  return ladder
}

// ---------------------------------------------------------------------------
// Derived numbers
// ---------------------------------------------------------------------------

export function sectionMarks(spec: SectionSpec): number {
  if (spec.marksDistribution && spec.marksDistribution.length > 0) {
    return spec.marksDistribution.reduce((sum, entry) => sum + entry.count * entry.marks, 0)
  }
  return spec.count * spec.marksPerQuestion
}

export function sectionQuestionCount(spec: SectionSpec): number {
  if (spec.marksDistribution && spec.marksDistribution.length > 0) {
    return spec.marksDistribution.reduce((sum, entry) => sum + entry.count, 0)
  }
  if (spec.typeMix) {
    return spec.typeMix.single + spec.typeMix.multiple + spec.typeMix.numeric
  }
  return spec.count
}

export function blueprintTotals(blueprint: ExamBlueprint): {
  totalQuestions: number
  totalMarks: number
} {
  return blueprint.sections.reduce(
    (totals, spec) => {
      const count = sectionQuestionCount(spec)
      return {
        totalQuestions: totals.totalQuestions + count,
        totalMarks: totals.totalMarks + sectionMarks(spec),
      }
    },
    { totalQuestions: 0, totalMarks: 0 },
  )
}

/** Question types a blueprint's papers can contain. */
export function blueprintResponseTypes(blueprint: ExamBlueprint): ResponseType[] {
  const types = new Set<ResponseType>()
  for (const spec of blueprint.sections) {
    if (spec.marksDistribution) {
      for (const entry of spec.marksDistribution) types.add(entry.responseType)
    } else if (spec.typeMix) {
      if (spec.typeMix.single > 0) types.add('single')
      if (spec.typeMix.multiple > 0) types.add('multiple')
      if (spec.typeMix.numeric > 0) types.add('numeric')
    } else {
      types.add('single')
    }
  }
  return Array.from(types)
}

// ---------------------------------------------------------------------------
// Semantic validation
// ---------------------------------------------------------------------------

export interface BlueprintIssue {
  path: string
  message: string
}

export function validateBlueprint(blueprint: ExamBlueprint): BlueprintIssue[] {
  const issues: BlueprintIssue[] = []
  const push = (path: string, message: string) => issues.push({ path, message })

  if (SINGLE_SECTION_MODES.has(blueprint.mode) && blueprint.sections.length !== 1) {
    push(
      'sections',
      `Mode ${blueprint.mode} builds exactly one section (received ${blueprint.sections.length})`,
    )
  }

  if (blueprint.mode === 'pyq' || blueprint.mode === 'pyq_full_paper') {
    for (const spec of blueprint.sections) {
      if (spec.source.strategy !== 'pyq') {
        push(`sections.${spec.id}.source.strategy`, `Mode ${blueprint.mode} requires the PYQ source strategy`)
      }
    }
  }
  if (blueprint.mode === 'pyq_full_paper') {
    const spec = blueprint.sections[0]
    if (spec && !spec.source.pyqPaperId) {
      push('sections.0.source.pyqPaperId', 'A previous-year full paper must name its paper id')
    }
  }
  if (blueprint.mode === 'adaptive') {
    const spec = blueprint.sections[0]
    if (spec?.difficultyMix) {
      push('sections.0.difficultyMix', 'Adaptive mode derives its own difficulty ladder; difficultyMix must stay null')
    }
  }

  const sectionIds = new Set<string>()
  const sectionCodes = new Set<string>()
  for (const [index, spec] of blueprint.sections.entries()) {
    const path = `sections.${index}`
    if (sectionIds.has(spec.id)) push(`${path}.id`, `Section id "${spec.id}" is used twice`)
    sectionIds.add(spec.id)
    if (sectionCodes.has(spec.code)) push(`${path}.code`, `Section code "${spec.code}" is used twice`)
    sectionCodes.add(spec.code)

    const count = sectionQuestionCount(spec)
    if (count < 1) {
      push(`${path}.count`, 'A section must ask for at least one question')
      continue
    }

    if (spec.difficultyMix) {
      const total = spec.difficultyMix.easy + spec.difficultyMix.medium + spec.difficultyMix.hard
      if (total !== count) {
        push(
          `${path}.difficultyMix`,
          `Difficulty mix (${total}) must equal the section question count (${count})`,
        )
      }
    }

    if (spec.marksDistribution) {
      const typeTotals: Record<ResponseType, number> = { single: 0, multiple: 0, numeric: 0 }
      for (const [slotIndex, entry] of spec.marksDistribution.entries()) {
        typeTotals[entry.responseType] += entry.count
        if (entry.marks < 1) {
          push(`${path}.marksDistribution.${slotIndex}.marks`, 'Marks must be at least 1')
        }
      }
      if (spec.typeMix) {
        for (const responseType of ['single', 'multiple', 'numeric'] as const) {
          if (spec.typeMix[responseType] !== typeTotals[responseType]) {
            push(
              `${path}.typeMix`,
              `typeMix.${responseType} (${spec.typeMix[responseType]}) disagrees with marksDistribution (${typeTotals[responseType]})`,
            )
          }
        }
      }
    } else if (spec.typeMix) {
      const total = spec.typeMix.single + spec.typeMix.multiple + spec.typeMix.numeric
      if (total !== spec.count) {
        push(
          `${path}.typeMix`,
          `Response-type mix (${total}) must equal the section question count (${spec.count})`,
        )
      }
    }

    const source = spec.source
    switch (source.strategy) {
      case 'bank':
        if (!source.bankCodes || source.bankCodes.length === 0) {
          push(`${path}.source.bankCodes`, 'Bank selection must name at least one bank code')
        }
        break
      case 'syllabus_unit':
        if (!source.syllabusUnits || source.syllabusUnits.length === 0) {
          push(`${path}.source.syllabusUnits`, 'Syllabus-based selection must name at least one unit')
        }
        break
      case 'topic':
        if (!source.topicIds || source.topicIds.length === 0) {
          push(`${path}.source.topicIds`, 'Topic-based selection must name at least one topic')
        }
        break
      case 'manual':
        if (!source.questionIds || source.questionIds.length === 0) {
          push(`${path}.source.questionIds`, 'Manual selection must list at least one question id')
        } else if (source.questionIds.length < count && !spec.allowDuplicates) {
          push(
            `${path}.source.questionIds`,
            `Manual selection lists ${source.questionIds.length} questions but the section needs ${count} (only possible with allowDuplicates)`,
          )
        }
        break
      default:
        break
    }
  }

  if (
    blueprint.randomization.perAttemptSeed === false &&
    (blueprint.randomization.seed === null || blueprint.randomization.seed === undefined)
  ) {
    push('randomization.seed', 'A stable seed is required when the paper is not re-seeded per attempt')
  }

  return issues
}

/** Parse + semantically validate a stored blueprint document. */
export function parseBlueprint(json: string): ExamBlueprint {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new Error('Blueprint is not valid JSON')
  }
  const parsed = examBlueprintSchema.safeParse(raw)
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues
        .map((issue) => `${issue.path.join('.') || 'blueprint'}: ${issue.message}`)
        .join('; '),
    )
  }
  const issues = validateBlueprint(parsed.data)
  if (issues.length > 0) {
    throw new Error(issues.map((issue) => `${issue.path}: ${issue.message}`).join('; '))
  }
  return parsed.data
}

// ---------------------------------------------------------------------------
// Codes
// ---------------------------------------------------------------------------

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no I/O/0/1

/** Short unique suffix for exam codes (4 chars, ~1.4M combinations). */
export function examCodeSuffix(seed: number): string {
  let value = seed >>> 0
  let suffix = ''
  for (let index = 0; index < 4; index += 1) {
    suffix += CODE_ALPHABET[value % CODE_ALPHABET.length]
    value = Math.floor(value / CODE_ALPHABET.length)
  }
  return suffix
}

export function slugifyTitle(title: string): string {
  const slug = title
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28)
    .replace(/-+$/g, '')
  return slug || 'MOCK'
}
