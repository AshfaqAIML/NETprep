/**
 * Syllabus change detection (Prompt 26 / doc 38 §3).
 *
 * PURE functions — no database access. Given two examination profile
 * versions they produce a structured, JSON-serializable diff of:
 *
 *   - the syllabus unit taxonomy each profile declares (explicit
 *     `metadata.syllabusUnits` codes, or the profile's leaf sections as the
 *     taxonomy fallback);
 *   - the section structure (added / removed leaf sections);
 *   - the examination pattern (duration, question count, marks, response
 *     types, per-section marks/question counts, negative-marking shape).
 *
 * The diff is the single source of truth for the annual workflow: it feeds
 * the SyllabusChangeRecord, drives the question mapping migration planner
 * and provides the year-over-year syllabus-change reporting. Nothing here
 * mutates questions, papers or results — detection only.
 */

import type { ExamProfile, ExamSection } from '@/lib/exam/types'
import type {
  PatternChange,
  RenamedUnit,
  SyllabusDiff,
  SyllabusDiffSummary,
  SyllabusUnitRef,
} from './types'

/** Leaf sections of a profile in delivery order. */
function leafSections(profile: ExamProfile): ExamSection[] {
  const out: ExamSection[] = []
  const walk = (sections: ExamSection[]): void => {
    for (const section of sections) {
      if (section.children?.length) walk(section.children)
      else out.push(section)
    }
  }
  walk(profile.sections)
  return out
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

/**
 * The syllabus unit taxonomy a profile declares.
 *
 * Resolution order:
 *   1. `metadata.syllabusUnits` — explicit unit-code list (new exam-year
 *      profiles declare their taxonomy here);
 *   2. `metadata.unitCode` — a unit-practice profile's single unit;
 *   3. leaf sections — a profile that does not declare units is diffed at
 *      section granularity (GATE: general-aptitude / engineering-math / …).
 */
export function extractSyllabusUnits(profile: ExamProfile): SyllabusUnitRef[] {
  const declared = profile.metadata?.syllabusUnits
  if (Array.isArray(declared) && declared.length > 0) {
    return declared
      .filter((code): code is string => typeof code === 'string' && code.length > 0)
      .map((code) => {
        const section = leafSections(profile).find(
          (leaf) => leaf.code === code || leaf.id === code,
        )
        return {
          code,
          name: section?.name ?? code,
          sectionCode: section?.code ?? null,
        }
      })
  }
  const unitCode = profile.metadata?.unitCode
  if (typeof unitCode === 'string' && unitCode.length > 0) {
    const section = leafSections(profile).find(
      (leaf) => leaf.code === unitCode || leaf.id === unitCode,
    )
    return [{ code: unitCode, name: section?.name ?? unitCode, sectionCode: section?.code ?? null }]
  }
  return leafSections(profile).map((leaf) => ({
    code: leaf.code,
    name: leaf.name,
    sectionCode: leaf.code,
  }))
}

function sectionRef(section: ExamSection): { id: string; code: string; name: string } {
  return { id: section.id, code: section.code, name: section.name }
}

/**
 * Compare the examination pattern of two profile versions. Returns one
 * descriptor per changed field; an empty list means the pattern is unchanged.
 */
export function diffExamPattern(baseline: ExamProfile, candidate: ExamProfile): PatternChange[] {
  const changes: PatternChange[] = []
  const compare = (
    path: string,
    before: number | string | string[] | null,
    after: number | string | string[] | null,
  ): void => {
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      changes.push({ path, before, after })
    }
  }

  compare('durationMinutes', baseline.durationMinutes, candidate.durationMinutes)
  compare('totalQuestions', baseline.totalQuestions, candidate.totalQuestions)
  compare('totalMarks', baseline.totalMarks, candidate.totalMarks)
  compare('questionTypes', [...baseline.questionTypes].sort(), [...candidate.questionTypes].sort())
  compare(
    'marking.incorrect',
    JSON.stringify(baseline.marking.incorrect),
    JSON.stringify(candidate.marking.incorrect),
  )
  compare(
    'marking.droppedQuestion',
    baseline.marking.droppedQuestion,
    candidate.marking.droppedQuestion,
  )

  const baseLeaves = leafSections(baseline)
  const candLeaves = leafSections(candidate)
  const byId = new Map(candLeaves.map((leaf) => [leaf.id, leaf]))
  for (const leaf of baseLeaves) {
    const next = byId.get(leaf.id)
    if (!next) continue
    compare(`sections.${leaf.id}.marks`, leaf.marks, next.marks)
    compare(`sections.${leaf.id}.questionCount`, leaf.questionCount, next.questionCount)
  }
  return changes
}

/**
 * Full structured diff between two profile versions: syllabus units
 * (added / removed / renamed), section structure and pattern changes.
 *
 * Renames are detected conservatively: a baseline-only unit whose
 * normalized name equals a candidate-only unit's name is reported as a
 * rename instead of a removal + addition, so the migration planner can
 * remap rather than retire those questions.
 */
export function diffSyllabus(baseline: ExamProfile, candidate: ExamProfile): SyllabusDiff {
  const baseUnits = extractSyllabusUnits(baseline)
  const candUnits = extractSyllabusUnits(candidate)

  const baseByCode = new Map(baseUnits.map((unit) => [unit.code, unit]))
  const candByCode = new Map(candUnits.map((unit) => [unit.code, unit]))

  const removed: SyllabusUnitRef[] = []
  const added: SyllabusUnitRef[] = []
  const renamed: RenamedUnit[] = []

  const removedCodes = baseUnits
    .filter((unit) => !candByCode.has(unit.code))
    .map((unit) => unit.code)
  const addedCodes = candUnits
    .filter((unit) => !baseByCode.has(unit.code))
    .map((unit) => unit.code)

  const usedAdded = new Set<string>()
  for (const removedCode of removedCodes) {
    const removedUnit = baseByCode.get(removedCode)
    /* c8 ignore next 3 -- defensive; removedCodes always resolve */
    if (!removedUnit) continue
    const match = candUnits.find(
      (unit) =>
        addedCodes.includes(unit.code) &&
        !usedAdded.has(unit.code) &&
        normalizeName(unit.name) === normalizeName(removedUnit.name),
    )
    if (match) {
      usedAdded.add(match.code)
      renamed.push({ from: removedUnit, to: match })
    } else {
      removed.push(removedUnit)
    }
  }
  for (const addedCode of addedCodes) {
    if (!usedAdded.has(addedCode)) {
      const unit = candByCode.get(addedCode)
      if (unit) added.push(unit)
    }
  }

  const baseLeaves = leafSections(baseline).map(sectionRef)
  const candLeafIds = new Set(leafSections(candidate).map((leaf) => leaf.id))
  const baseLeafIds = new Set(baseLeaves.map((leaf) => leaf.id))
  const removedSections = baseLeaves.filter((leaf) => !candLeafIds.has(leaf.id))
  const addedSections = leafSections(candidate)
    .map(sectionRef)
    .filter((leaf) => !baseLeafIds.has(leaf.id))

  return {
    baseline: { code: baseline.code, version: baseline.version },
    candidate: { code: candidate.code, version: candidate.version },
    addedUnits: added,
    removedUnits: removed,
    renamedUnits: renamed,
    addedSections,
    removedSections,
    patternChanges: diffExamPattern(baseline, candidate),
  }
}

/** Flat summary of a diff (mirrored onto SyllabusChangeRecord columns). */
export function summarizeDiff(diff: SyllabusDiff): SyllabusDiffSummary {
  return {
    addedUnits: diff.addedUnits.length,
    removedUnits: diff.removedUnits.length,
    renamedUnits: diff.renamedUnits.length,
    patternChanges: diff.patternChanges.length,
    hasRemovals:
      diff.removedUnits.length > 0 ||
      diff.removedSections.length > 0 ||
      diff.renamedUnits.length > 0,
    hasChanges:
      diff.addedUnits.length > 0 ||
      diff.removedUnits.length > 0 ||
      diff.renamedUnits.length > 0 ||
      diff.addedSections.length > 0 ||
      diff.removedSections.length > 0 ||
      diff.patternChanges.length > 0,
  }
}
