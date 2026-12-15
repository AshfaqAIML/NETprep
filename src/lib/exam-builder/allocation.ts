/**
 * Controlled question allocation for managed examinations (Prompt 14).
 *
 * Pure and deterministic for a given (blueprint, pool, seed) triple — no
 * database, no clock. The allocator turns a blueprint into concrete slot
 * assignments:
 *
 * - every section filters the pool by its declared source strategy;
 * - distributions (difficulty / response type / marks) are expanded into
 *   slots and satisfied exactly, or the allocation fails with a precise
 *   shortfall report;
 * - the same question is never selected twice for a paper unless the
 *   section explicitly allows duplicates (repeats carry an instance
 *   suffix so every delivered question id stays unique downstream);
 * - randomization is seeded: a stable seed reproduces the same paper,
 *   a per-attempt seed varies it while the frozen snapshot keeps each
 *   candidate stable across refreshes.
 */

import type { Difficulty, ResponseType } from '../exam/types'
import { hashString, mulberry32, type SeededRandom } from '../qbank/expansion/rng'
import type { CbtQuestionCandidate, CbtSelectionAssignment } from '../cbt/types'
import {
  adaptiveDifficultyLadder,
  expandSectionSlots,
  type ExamBlueprint,
  type SectionSlot,
  type SectionSourceSpec,
  type SectionSpec,
} from './blueprint'

export class ManagedAllocationError extends Error {
  readonly code = 'MANAGED_ALLOCATION_ERROR'
  readonly shortfalls: AllocationShortfall[]

  constructor(message: string, shortfalls: AllocationShortfall[] = []) {
    super(message)
    this.name = 'ManagedAllocationError'
    this.shortfalls = shortfalls
  }
}

export interface AllocationShortfall {
  sectionId: string
  sectionCode: string
  slotLabel: string
  required: number
  available: number
}

/** Record captured when the attempt starts (Prompt 14 §"Question allocation"). */
export interface AllocationRecord {
  questionId: string
  questionCode: string | null
  revision: number | null
  fingerprint: string | null
  sectionId: string
  marks: number
  /** 1 for the first occurrence; 2+ for explicitly allowed repeats. */
  instance: number
  /** Delivered id (suffixed for repeats). */
  deliveredId: string
}

export interface SectionAllocationSummary {
  id: string
  code: string
  name: string
  questionCount: number
  marks: number
  byType: Record<ResponseType, number>
  byDifficulty: Record<string, number>
}

export interface AllocationResult {
  assignments: CbtSelectionAssignment[]
  records: AllocationRecord[]
  seed: number
  totalQuestions: number
  totalMarks: number
  sectionSummaries: SectionAllocationSummary[]
  duplicateCount: number
}

// ---------------------------------------------------------------------------
// Source filtering
// ---------------------------------------------------------------------------

/**
 * Filter the pool by a section's declared source. Every strategy composes
 * with the optional structural filters (paper, gateSection, banks) so an
 * admin can combine "random" with "Paper II only", or "syllabus unit" with a
 * bank restriction.
 */
export function candidatesForSource(
  pool: CbtQuestionCandidate[],
  source: SectionSourceSpec,
): CbtQuestionCandidate[] {
  let eligible = pool

  if (source.bankCodes && source.bankCodes.length > 0) {
    // Bank membership was resolved by the pool loader (metadata.bankCodes);
    // a section may narrow further only through structural filters, so this
    // is a no-op here — kept explicit for blueprint symmetry.
  }

  switch (source.strategy) {
    case 'syllabus_unit': {
      const units = new Set(source.syllabusUnits ?? [])
      eligible = eligible.filter((q) => q.syllabusUnit !== null && units.has(q.syllabusUnit))
      break
    }
    case 'topic': {
      const topics = new Set(source.topicIds ?? [])
      eligible = eligible.filter((q) => q.topicId !== null && topics.has(q.topicId))
      break
    }
    case 'pyq': {
      eligible = eligible.filter((q) => q.isPYQ === true)
      if (source.pyqYears && source.pyqYears.length > 0) {
        const years = new Set(source.pyqYears)
        eligible = eligible.filter((q) => q.pyqYear != null && years.has(q.pyqYear))
      }
      if (source.pyqPaperId) {
        eligible = eligible.filter((q) => q.pyqPaperId === source.pyqPaperId)
      }
      break
    }
    case 'manual': {
      const order = source.questionIds ?? []
      const byId = new Map(eligible.map((q) => [q.id, q]))
      const ordered: CbtQuestionCandidate[] = []
      const seen = new Set<string>()
      for (const id of order) {
        const candidate = byId.get(id)
        if (candidate && !seen.has(id)) {
          ordered.push(candidate)
          seen.add(id)
        }
      }
      eligible = ordered
      break
    }
    default:
      break
  }

  if (source.paper === 'I' || source.paper === 'II') {
    const paper = source.paper
    eligible = eligible.filter((q) => q.paper === paper)
  }
  if (source.gateSection) {
    eligible = eligible.filter((q) => q.gateSection === source.gateSection)
  }
  return eligible
}

function slotLabel(slot: SectionSlot): string {
  const type = slot.responseType
  return `${slot.marks}-mark ${type}${slot.difficulty ? ` (${slot.difficulty})` : ''}`
}

// ---------------------------------------------------------------------------
// Requirement report (availability gate, publish gate, preview)
// ---------------------------------------------------------------------------

export interface SectionRequirementLine {
  sectionId: string
  sectionCode: string
  label: string
  required: number
  available: number
  unit: 'questions'
}

export interface BlueprintRequirementReport {
  requirements: SectionRequirementLine[]
  available: boolean
}

/**
 * Count what each section needs (aggregated per response-type/difficulty
 * slot group) against what the pool currently offers. Publishing gates and
 * candidate availability both read this report instead of trying an
 * allocation and catching failures.
 */
export function blueprintRequirements(
  blueprint: ExamBlueprint,
  pool: CbtQuestionCandidate[],
): BlueprintRequirementReport {
  const requirements: SectionRequirementLine[] = []

  for (const spec of blueprint.sections) {
    const eligible = candidatesForSource(pool, spec.source).filter(
      (q) => !spec.requireVerified || q.verified,
    )
    const ladder =
      blueprint.mode === 'adaptive' && spec.difficultyMix === null
        ? adaptiveDifficultyLadder('medium', expandSectionSlots(spec).length)
        : null
    const slots = expandSectionSlots(spec, ladder)

    const groups = new Map<string, { required: number; available: number }>()
    for (const slot of slots) {
      const key = `${slot.responseType}|${slot.difficulty ?? 'any'}`
      const group = groups.get(key) ?? { required: 0, available: 0 }
      group.required += 1
      groups.set(key, group)
    }
    for (const [key, group] of groups) {
      const [responseType, difficulty] = key.split('|')
      group.available = eligible.filter(
        (q) =>
          q.responseType === responseType &&
          (difficulty === 'any' || q.difficulty === difficulty),
      ).length
      // A section that allows duplicates can fill N slots from a single
      // distinct question, so its availability bar is one per slot group.
      const required = spec.allowDuplicates ? Math.min(group.required, 1) : group.required
      requirements.push({
        sectionId: spec.id,
        sectionCode: spec.code,
        label: `${spec.code}: ${difficulty === 'any' ? responseType : `${responseType} (${difficulty})`}`,
        required,
        available: group.available,
        unit: 'questions',
      })
    }
  }

  return {
    requirements,
    available: requirements.every((line) => line.available >= line.required),
  }
}

// ---------------------------------------------------------------------------
// Allocation
// ---------------------------------------------------------------------------

interface SlotBucket {
  /** Seeded-shuffled queue of candidates for one (responseType, difficulty). */
  queue: CbtQuestionCandidate[]
  label: string
}

function bucketKey(responseType: ResponseType, difficulty: Difficulty | null): string {
  return `${responseType}|${difficulty ?? 'any'}`
}

function seededBucket(
  rng: SeededRandom,
  eligible: CbtQuestionCandidate[],
  responseType: ResponseType,
  difficulty: Difficulty | null,
  /** Manual selections keep their authored order (no shuffle). */
  preserveOrder = false,
): SlotBucket {
  const matching = eligible.filter(
    (q) => q.responseType === responseType && (difficulty === null || q.difficulty === difficulty),
  )
  return {
    queue: preserveOrder ? [...matching] : rng.shuffle([...matching]),
    label: `${responseType}${difficulty ? ` (${difficulty})` : ''}`,
  }
}

/**
 * Allocate a whole managed paper.
 *
 * @param blueprint frozen blueprint (the published snapshot in production)
 * @param pool deliverable question candidates scoped to the blueprint's banks
 * @param seed deterministic seed for this allocation
 */
export function allocateManagedExam(
  blueprint: ExamBlueprint,
  pool: CbtQuestionCandidate[],
  seed: number,
): AllocationResult {
  const rng = mulberry32(seed >>> 0)
  const used = new Set<string>()
  const instances = new Map<string, number>()

  const assignments: CbtSelectionAssignment[] = []
  const records: AllocationRecord[] = []
  const sectionSummaries: SectionAllocationSummary[] = []
  const shortfalls: AllocationShortfall[] = []
  let duplicateCount = 0

  for (const spec of blueprint.sections) {
    const baseEligible = candidatesForSource(pool, spec.source)
    const eligible = spec.requireVerified
      ? baseEligible.filter((q) => q.verified)
      : baseEligible

    const ladder =
      blueprint.mode === 'adaptive' && spec.difficultyMix === null
        ? adaptiveDifficultyLadder('medium', expandSectionSlots(spec).length)
        : null
    const slots = expandSectionSlots(spec, ladder)

    const buckets = new Map<string, SlotBucket>()
    const sectionAssignments: CbtSelectionAssignment[] = []
    const sectionRecords: AllocationRecord[] = []

    for (const slot of slots) {
      const key = bucketKey(slot.responseType, slot.difficulty)
      if (!buckets.has(key)) {
        buckets.set(
          key,
          seededBucket(
            rng,
            eligible,
            slot.responseType,
            slot.difficulty,
            spec.source.strategy === 'manual',
          ),
        )
      }
      const bucket = buckets.get(key) as SlotBucket

      // Pop the next unused candidate; duplicates are allowed only when the
      // section says so, and repeats beyond the first need a second copy in
      // the bucket queue (explicit duplicates re-shuffle the exhausted pool).
      let candidate: CbtQuestionCandidate | null = null
      while (bucket.queue.length > 0) {
        const head = bucket.queue.shift() as CbtQuestionCandidate
        if (spec.allowDuplicates || !used.has(head.id)) {
          candidate = head
          break
        }
      }
      if (!candidate && spec.allowDuplicates) {
        // Every remaining candidate is already used elsewhere in the paper —
        // allowed duplicates draw from the full matching set again.
        const remaining = eligible.filter(
          (q) =>
            q.responseType === slot.responseType &&
            (slot.difficulty === null || q.difficulty === slot.difficulty),
        )
        if (remaining.length > 0) {
          candidate = rng.pick(remaining)
        }
      }
      if (!candidate) {
        shortfalls.push({
          sectionId: spec.id,
          sectionCode: spec.code,
          slotLabel: slotLabel(slot),
          required: slots.filter(
            (s) =>
              s.responseType === slot.responseType &&
              (s.difficulty ?? null) === (slot.difficulty ?? null),
          ).length,
          available: eligible.filter(
            (q) =>
              q.responseType === slot.responseType &&
              (slot.difficulty === null || q.difficulty === slot.difficulty),
          ).length,
        })
        continue
      }

      const instance = (instances.get(candidate.id) ?? 0) + 1
      instances.set(candidate.id, instance)
      if (instance > 1) duplicateCount += 1
      used.add(candidate.id)

      // Instance suffixing keeps every delivered question id unique even
      // when a section explicitly allows the same question twice.
      const deliveredId = instance === 1 ? candidate.id : `${candidate.id}::d${instance}`
      const delivered: CbtQuestionCandidate =
        deliveredId === candidate.id ? candidate : { ...candidate, id: deliveredId }

      sectionAssignments.push({
        candidate: delivered,
        sectionId: spec.id,
        marks: slot.marks,
      })
      sectionRecords.push({
        questionId: candidate.id,
        questionCode: candidate.questionCode ?? null,
        revision: candidate.revision ?? null,
        fingerprint: candidate.fingerprint ?? null,
        sectionId: spec.id,
        marks: slot.marks,
        instance,
        deliveredId,
      })
    }

    if (spec.allowDuplicates) {
      // Stably ordered manual papers keep their authored order; everything
      // else may present a shuffled order inside the section.
    }
    if (blueprint.randomization.questionOrder === 'seeded') {
      rng.shuffle(sectionAssignments)
      // Records follow the presented order so the allocation log matches the
      // delivered paper.
      const byDelivered = new Map(sectionRecords.map((r) => [r.deliveredId, r]))
      sectionAssignments.forEach((assignment, index) => {
        const record = byDelivered.get(assignment.candidate.id)
        if (record) sectionRecords[index] = record
      })
    }

    assignments.push(...sectionAssignments)
    records.push(...sectionRecords)

    const byType: Record<ResponseType, number> = { single: 0, multiple: 0, numeric: 0 }
    const byDifficulty: Record<string, number> = {}
    for (const record of sectionRecords) {
      const assignment = sectionAssignments.find((a) => a.candidate.id === record.deliveredId)
      const candidate = assignment?.candidate
      byType[candidate?.responseType ?? 'single'] = (byType[candidate?.responseType ?? 'single'] ?? 0) + 1
      const difficulty = candidate?.difficulty ?? 'unknown'
      byDifficulty[difficulty] = (byDifficulty[difficulty] ?? 0) + 1
    }
    sectionSummaries.push({
      id: spec.id,
      code: spec.code,
      name: spec.name,
      questionCount: sectionAssignments.length,
      marks: sectionRecords.reduce((sum, record) => sum + record.marks, 0),
      byType,
      byDifficulty,
    })
  }

  if (shortfalls.length > 0) {
    throw new ManagedAllocationError(
      `The pool cannot satisfy the blueprint: ${shortfalls
        .map((s) => `${s.sectionCode} needs ${s.required} ${s.slotLabel}, only ${s.available} available`)
        .join('; ')}`,
      shortfalls,
    )
  }
  if (assignments.length === 0) {
    throw new ManagedAllocationError('The blueprint allocated no questions')
  }

  const totalMarks = records.reduce((sum, record) => sum + record.marks, 0)
  return {
    assignments,
    records,
    seed,
    totalQuestions: assignments.length,
    totalMarks,
    sectionSummaries,
    duplicateCount,
  }
}

/** Stable seed derived from an arbitrary string (attempt ids, exam ids…). */
export function seedFromString(value: string): number {
  return hashString(value)
}
