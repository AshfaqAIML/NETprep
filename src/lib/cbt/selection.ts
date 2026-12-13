/**
 * Pure, deterministic paper selection for CBT attempts.
 *
 * The selector never touches the database. It receives question candidates and
 * a frozen examination profile, then returns an ordered assignment of
 * questions to leaf sections with exact marks. The caller converts the result
 * into a frozen attempt snapshot and validates it with the engine before any
 * attempt is created.
 */

import { findSection, getLeafSections } from '../exam/blueprint'
import {
  UGC_FULL_PAPER_UNIT_QUESTION_COUNT,
  ugcUnitByCode,
} from '../exam/ugc-units'
import type { ExamProfile, ExamSection } from '../exam/types'
import type {
  CbtQuestionCandidate,
  CbtSelectionAssignment,
} from './types'

export class CbtSelectionError extends Error {
  readonly code = 'CBT_SELECTION_ERROR'

  constructor(message: string) {
    super(message)
    this.name = 'CbtSelectionError'
  }
}

const DIFFICULTY_RANK: Record<string, number> = {
  easy: 0,
  medium: 1,
  hard: 2,
}

function byId(a: CbtQuestionCandidate, b: CbtQuestionCandidate): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

function sortForSelection(a: CbtQuestionCandidate, b: CbtQuestionCandidate): number {
  if (a.verified !== b.verified) return a.verified ? -1 : 1
  const difficulty = (DIFFICULTY_RANK[a.difficulty] ?? 9) - (DIFFICULTY_RANK[b.difficulty] ?? 9)
  if (difficulty !== 0) return difficulty
  return byId(a, b)
}

/**
 * Round-robin across topics so a full paper covers the syllabus rather than
 * exhausting one topic before moving on. Selection is deterministic for a
 * given candidate pool.
 */
export function roundRobinByTopic(
  pool: CbtQuestionCandidate[],
  limit: number,
): CbtQuestionCandidate[] {
  if (limit <= 0) return []
  const groups = new Map<string, CbtQuestionCandidate[]>()
  for (const question of pool) {
    const key = question.topicId ?? question.unitName ?? 'unassigned'
    const list = groups.get(key) ?? []
    list.push(question)
    groups.set(key, list)
  }

  const keys = Array.from(groups.keys()).sort()
  for (const key of keys) {
    groups.get(key)?.sort(sortForSelection)
  }

  const selected: CbtQuestionCandidate[] = []
  let depth = 0
  while (selected.length < limit) {
    let added = false
    for (const key of keys) {
      const question = groups.get(key)?.[depth]
      if (!question) continue
      selected.push(question)
      added = true
      if (selected.length === limit) break
    }
    if (!added) break
    depth += 1
  }
  return selected
}

function requireSection(profile: ExamProfile, sectionId: string): ExamSection {
  const section = findSection(profile, sectionId)
  if (!section) {
    throw new CbtSelectionError(
      `Profile ${profile.code} does not define the section "${sectionId}"`,
    )
  }
  return section
}

function fixedMarksForSection(section: ExamSection): number[] {
  return section.questionRules
    .filter((rule) => rule.count !== undefined)
    .flatMap((rule) => Array.from({ length: rule.count ?? 0 }, () => rule.marks))
}

function singleMarkValue(section: ExamSection): number {
  const rule = section.questionRules.find((candidate) => candidate.responseType === 'single')
  if (!rule) {
    throw new CbtSelectionError(`Section "${section.id}" has no single-response rule`)
  }
  return rule.marks
}

function selectSingleSection(
  profile: ExamProfile,
  sectionId: string,
  pool: CbtQuestionCandidate[],
  count: number,
): CbtSelectionAssignment[] {
  const section = requireSection(profile, sectionId)
  const marks = singleMarkValue(section)
  const eligible = pool.filter((question) => question.responseType === 'single')
  const selected = roundRobinByTopic(eligible, count)
  if (selected.length < count) {
    throw new CbtSelectionError(
      `Section "${sectionId}" needs ${count} single-response questions but only ${selected.length} are available`,
    )
  }
  return selected.map((candidate) => ({ candidate, sectionId, marks }))
}

/**
 * Assign 1/2-mark slots to a marks-fixed section (e.g. a GATE subject
 * component). The official pattern fixes the component's marks, not its
 * individual question count, so the planned count comes from the section's
 * `selection.plannedCount` (or its official `questionCount` when one exists)
 * and the number of two-mark questions is derived from `marks - count`.
 */
function selectMarksFixedSection(
  section: ExamSection,
  pool: CbtQuestionCandidate[],
  count: number,
): CbtSelectionAssignment[] {
  const sectionId = section.id
  const twoMarkCount = section.marks - count
  if (twoMarkCount < 0 || twoMarkCount > count) {
    throw new CbtSelectionError(
      `Section "${sectionId}" cannot be assembled from ${count} questions worth ${section.marks} marks using 1/2-mark questions`,
    )
  }

  const special = pool
    .filter((question) => question.responseType !== 'single')
    .sort((a, b) => {
      const sectionPriority =
        Number(b.gateSection === sectionId) - Number(a.gateSection === sectionId)
      if (sectionPriority !== 0) return sectionPriority
      if (a.verified !== b.verified) return a.verified ? -1 : 1
      return byId(a, b)
    })

  const regular = pool
    .filter((question) => question.responseType === 'single')
    .sort((a, b) => {
      const sectionPriority =
        Number(b.gateSection === sectionId) - Number(a.gateSection === sectionId)
      if (sectionPriority !== 0) return sectionPriority
      return byId(a, b)
    })

  // Keep every available MSQ/NAT in the paper (up to the section size), then
  // fill the remaining slots with a topic-balanced single-response selection.
  const selected: CbtQuestionCandidate[] = special.slice(0, count)
  if (selected.length < count) {
    const regularNeeded = count - selected.length
    const regularSelected = roundRobinByTopic(regular, regularNeeded)
    selected.push(...regularSelected)
  }

  if (selected.length < count) {
    throw new CbtSelectionError(
      `Section "${sectionId}" needs ${count} questions but only ${selected.length} are available`,
    )
  }

  // Two-mark slots take every MSQ/NAT first (all special formats are worth
  // two marks), then the hardest single-response questions. One-mark slots take
  // the remainder. GATE presents one-mark questions before two-mark questions.
  const ranked = [...selected].sort((a, b) => {
    const specialPriority =
      Number(b.responseType !== 'single') - Number(a.responseType !== 'single')
    if (specialPriority !== 0) return specialPriority
    const difficulty =
      (DIFFICULTY_RANK[b.difficulty] ?? 0) - (DIFFICULTY_RANK[a.difficulty] ?? 0)
    if (difficulty !== 0) return difficulty
    return byId(a, b)
  })
  const twoMarkQuestions = ranked.slice(0, twoMarkCount)
  const oneMarkQuestions = ranked.slice(twoMarkCount)

  return [
    ...oneMarkQuestions.map((candidate) => ({ candidate, sectionId, marks: 1 })),
    ...twoMarkQuestions.map((candidate) => ({ candidate, sectionId, marks: 2 })),
  ]
}

/**
 * Fixed-slot section semantics (e.g. GATE General Aptitude): the official
 * pattern fixes both the count and the marks of every response type, so the
 * question rules provide the exact mark slots. Easier questions get the
 * one-mark slots; harder questions get two marks.
 */
function selectFixedSlotSection(
  section: ExamSection,
  pool: CbtQuestionCandidate[],
): CbtSelectionAssignment[] {
  const sectionId = section.id
  const slots = fixedMarksForSection(section)
  const count = slots.length
  const eligible = pool.filter((question) => question.responseType === 'single')
  const selected = roundRobinByTopic(eligible, count)
  if (selected.length < count) {
    throw new CbtSelectionError(
      `Section "${sectionId}" needs ${count} single-response questions but only ${selected.length} are available`,
    )
  }

  // Easier questions get the one-mark slots; harder questions get two marks.
  const ordered = [...selected].sort((a, b) => {
    const difficulty =
      (DIFFICULTY_RANK[a.difficulty] ?? 9) - (DIFFICULTY_RANK[b.difficulty] ?? 9)
    if (difficulty !== 0) return difficulty
    return byId(a, b)
  })
  const sortedSlots = [...slots].sort((a, b) => a - b)
  return ordered.map((candidate, index) => ({
    candidate,
    sectionId,
    marks: sortedSlots[index] ?? sortedSlots[sortedSlots.length - 1] ?? 1,
  }))
}

/**
 * Topic-balanced section semantics (e.g. a UGC paper): the section declares
 * its official topic ids (`selection.topicIds`), and the selector draws an
 * equal share from each topic so a full paper covers the whole syllabus
 * instead of exhausting whichever topics happen to be largest.
 */
function selectTopicBalancedSection(
  profile: ExamProfile,
  section: ExamSection,
  pool: CbtQuestionCandidate[],
): CbtSelectionAssignment[] {
  const sectionId = section.id
  const topicIds = section.selection?.topicIds ?? []
  const count = section.questionCount
  if (topicIds.length === 0 || count === null) {
    throw new CbtSelectionError(
      `Section "${sectionId}" declares topic-balanced selection without topics or a fixed question count`,
    )
  }
  if (count % topicIds.length !== 0) {
    throw new CbtSelectionError(
      `Section "${sectionId}" has ${count} questions which cannot be split evenly across ${topicIds.length} topics`,
    )
  }
  const marks = singleMarkValue(section)
  const perTopic = count / topicIds.length
  const assignments: CbtSelectionAssignment[] = []
  const shortfalls: string[] = []

  for (const topicId of topicIds) {
    const eligible = pool.filter(
      (question) =>
        question.responseType === 'single' && question.syllabusUnit === topicId,
    )
    const selected = roundRobinByTopic(eligible, perTopic)
    if (selected.length < perTopic) {
      shortfalls.push(`${topicId} (${selected.length}/${perTopic})`)
      continue
    }
    for (const candidate of selected) {
      assignments.push({ candidate, sectionId, marks })
    }
  }

  if (shortfalls.length > 0) {
    throw new CbtSelectionError(
      `Section "${sectionId}" is missing topic coverage: ${shortfalls.join(', ')}`,
    )
  }
  return assignments
}

/**
 * Sectional practice draws only from the requested official unit. The profile
 * carries the unit code in metadata so no profile-code switch is needed.
 */
export function selectUgcUnitPractice(
  profile: ExamProfile,
  pool: CbtQuestionCandidate[],
): CbtSelectionAssignment[] {
  const requested =
    typeof profile.metadata?.practiceUnit === 'string'
      ? profile.metadata.practiceUnit
      : null
  const unit = ugcUnitByCode(requested)
  if (!unit) {
    throw new CbtSelectionError(
      `Profile ${profile.code} does not name a valid official unit`,
    )
  }

  const sectionId = unit.paper === 'I' ? 'paper-1' : 'paper-2'
  const section = requireSection(profile, sectionId)
  const count =
    section.questionCount ?? UGC_FULL_PAPER_UNIT_QUESTION_COUNT[unit.paper]
  const marks = singleMarkValue(section)
  const eligible = pool.filter(
    (question) =>
      question.paper === unit.paper &&
      question.responseType === 'single' &&
      question.syllabusUnit === unit.code,
  )
  const selected = roundRobinByTopic(eligible, count)
  if (selected.length < count) {
    throw new CbtSelectionError(
      `Unit ${unit.code} ${unit.shortName} needs ${count} questions but only ${selected.length} are available`,
    )
  }
  return selected.map((candidate) => ({ candidate, sectionId, marks }))
}

/**
 * Question pools for paper selection, keyed by the pool names the examination
 * profiles declare on their leaf sections (`selection.poolKey`). Known keys
 * include `paperOne`, `paperTwo`, `generalAptitude`, `engineeringMathematics`,
 * `computerScience` and `dataScience`; any future profile may introduce more.
 */
export type CbtSelectionPools = Record<string, CbtQuestionCandidate[] | undefined>

function poolForSection(
  pools: CbtSelectionPools,
  section: ExamSection,
): CbtQuestionCandidate[] {
  const key = section.selection?.poolKey ?? section.id
  return pools[key] ?? pools[section.id] ?? []
}

/**
 * Assemble one leaf section from its own configuration.
 *
 * The dispatch is driven purely by the section's declared question rules and
 * selection settings — never by the exam family or profile code:
 *
 * 1. declared official topics (`selection.topicIds`) with a fixed question
 *    count -> topic-balanced semantics (an equal share per official unit);
 * 2. rules with fixed counts -> fixed-slot semantics (exact mark slots);
 * 3. a single denomination with declared topics -> topic-balanced semantics;
 * 4. a single denomination -> uniform single-response semantics;
 * 5. otherwise -> marks-fixed semantics (plannedCount, 1/2-mark derivation).
 *
 * Topic-balanced selection is checked before fixed-slot semantics: a section
 * that names its official topics (e.g. UGC NET papers) must receive an equal
 * share from every unit, and its question rules legitimately carry counts to
 * fix the mark denomination. A section without `topicIds` (e.g. GATE General
 * Aptitude) still takes fixed-slot semantics.
 */
function selectLeafSection(
  profile: ExamProfile,
  section: ExamSection,
  pool: CbtQuestionCandidate[],
): CbtSelectionAssignment[] {
  const topicBalanced =
    section.selection?.topicIds !== undefined &&
    section.selection.topicIds.length > 0 &&
    section.questionCount !== null
  if (topicBalanced) {
    return selectTopicBalancedSection(profile, section, pool)
  }

  if (fixedMarksForSection(section).length > 0) {
    return selectFixedSlotSection(section, pool)
  }

  const denominations = Array.from(
    new Set(section.questionRules.map((rule) => rule.marks)),
  )
  const count = section.questionCount ?? section.selection?.plannedCount ?? null

  if (denominations.length === 1) {
    if (count !== null) {
      return selectSingleSection(profile, section.id, pool, count)
    }
  }

  if (count === null) {
    throw new CbtSelectionError(
      `Section "${section.id}" declares neither an official question count nor a planned count; cannot assemble`,
    )
  }
  return selectMarksFixedSection(section, pool, count)
}

/**
 * Configuration-driven paper selection (Prompt 5).
 *
 * The dispatcher walks the profile's leaf sections and assembles each from the
 * pool named by its `selection.poolKey`. Sectional practice profiles are
 * recognised by `metadata.unitPractice`. No exam-specific condition (family
 * or profile code) appears here: adding a new examination requires only a new
 * profile, not a selector change.
 */
export function selectCbtPaper(
  profile: ExamProfile,
  pools: CbtSelectionPools,
): CbtSelectionAssignment[] {
  if (profile.metadata?.unitPractice === true) {
    return selectUgcUnitPractice(profile, [
      ...(pools.paperOne ?? []),
      ...(pools.paperTwo ?? []),
    ])
  }

  const assignments: CbtSelectionAssignment[] = []
  for (const node of getLeafSections(profile)) {
    assignments.push(
      ...selectLeafSection(profile, node.section, poolForSection(pools, node.section)),
    )
  }
  if (assignments.length === 0) {
    throw new CbtSelectionError(`Profile ${profile.code} defines no selectable sections`)
  }
  return assignments
}
