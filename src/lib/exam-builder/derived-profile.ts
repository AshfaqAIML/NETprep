/**
 * Derived examination profiles for managed exams (Prompt 14).
 *
 * A managed examination reuses the entire CBT delivery stack — validation,
 * paper building, attempt lifecycle, scoring, results — by presenting itself
 * as a profile derived on the fly from the frozen blueprint plus the base
 * profile's interface defaults (marking scheme, navigation rules, language
 * policy, accessibility). The derived profile is never registered in the
 * profile store: it exists only for one allocation and the frozen snapshot
 * carries its effects onward.
 */

import type {
  Difficulty,
  ExamProfile,
  ExamSection,
  QuestionPresentationType,
  QuestionRule,
  ResponseType,
  SectionKind,
} from '../exam/types'
import {
  blueprintResponseTypes,
  blueprintTotals,
  sectionMarks,
  sectionQuestionCount,
  type ExamBlueprint,
  type MarksSlotSpec,
  type SectionSpec,
} from './blueprint'

/** Every presentation format the CBT engine knows (managed papers may use all). */
const ALL_PRESENTATION_TYPES: QuestionPresentationType[] = [
  'text',
  'passage',
  'table',
  'diagram',
  'code',
  'mathematical',
  'data-interpretation',
]

/** Section kind that best describes an admin-authored component. */
const MANAGED_SECTION_KIND: SectionKind = 'custom'

function rulesForSection(spec: SectionSpec): QuestionRule[] {
  const byPair = new Map<string, QuestionRule & { slots: number }>()

  const addRule = (responseType: ResponseType, marks: number) => {
    const key = `${responseType}:${marks}`
    const existing = byPair.get(key)
    if (existing) {
      existing.slots += 1
    } else {
      byPair.set(key, { responseType, marks, slots: 1 })
    }
  }

  if (spec.marksDistribution && spec.marksDistribution.length > 0) {
    for (const entry of spec.marksDistribution as MarksSlotSpec[]) {
      for (let i = 0; i < entry.count; i += 1) addRule(entry.responseType, entry.marks)
    }
  } else if (spec.typeMix) {
    const entries: Array<[ResponseType, number]> = [
      ['single', spec.typeMix.single],
      ['multiple', spec.typeMix.multiple],
      ['numeric', spec.typeMix.numeric],
    ]
    for (const [responseType, count] of entries) {
      for (let i = 0; i < count; i += 1) addRule(responseType, spec.marksPerQuestion)
    }
  } else {
    for (let i = 0; i < spec.count; i += 1) {
      addRule('single', spec.marksPerQuestion)
    }
  }

  return Array.from(byPair.values()).map(({ slots, ...rule }) => ({ ...rule, count: slots }))
}

function derivedSections(blueprint: ExamBlueprint): ExamSection[] {
  return blueprint.sections.map((spec, index) => ({
    id: spec.id,
    code: spec.code,
    name: spec.name,
    kind: MANAGED_SECTION_KIND,
    order: index + 1,
    questionCount: sectionQuestionCount(spec),
    marks: sectionMarks(spec),
    questionRules: rulesForSection(spec),
  }))
}

export interface DerivedProfileInput {
  code: string
  title: string
  blueprintVersion: number
  blueprint: ExamBlueprint
  base: ExamProfile
}

/**
 * Derive the delivery profile for one managed-exam allocation. Totals and
 * section geometry come from the blueprint; interface rules come from the
 * base profile; question/presentation types are widened so a custom paper
 * can carry formats the official pattern never uses.
 */
export function deriveProfileForManagedExam(input: DerivedProfileInput): ExamProfile {
  const { code, title, blueprint, base, blueprintVersion } = input
  const totals = blueprintTotals(blueprint)

  const marking = structuredClone(base.marking)
  if (blueprint.negativeMarking === 'none') {
    marking.incorrect = {
      ...marking.incorrect,
      single: { mode: 'none' },
    }
  }

  const questionTypes = new Set<ResponseType>([
    ...base.questionTypes,
    ...blueprintResponseTypes(blueprint),
  ])

  const metadata: ExamProfile['metadata'] = {
    ...(base.metadata ?? {}),
    managedExam: true,
    managedMode: blueprint.mode,
  }
  if (blueprint.bankCodes.length > 0) {
    metadata.bankCodes = blueprint.bankCodes
  } else if (Array.isArray(base.metadata?.bankCodes)) {
    metadata.bankCodes = base.metadata.bankCodes
  }

  return {
    ...base,
    id: `managed-${code.toLowerCase()}`,
    code,
    name: title,
    shortName: title.length > 48 ? `${title.slice(0, 45)}…` : title,
    version: String(blueprintVersion),
    status: 'published',
    publishedAt: new Date().toISOString(),
    effectiveFrom: new Date().toISOString(),
    effectiveTo: null,
    supersedes: null,
    durationMinutes: blueprint.durationMinutes ?? base.durationMinutes,
    totalQuestions: totals.totalQuestions,
    totalMarks: totals.totalMarks,
    questionTypes: Array.from(questionTypes),
    presentationTypes: [...ALL_PRESENTATION_TYPES],
    sections: derivedSections(blueprint),
    marking,
    instructions: [...base.instructions, ...blueprint.instructions],
    metadata,
  }
}

/** Marker read by the delivery stack to know an attempt is managed. */
export function isManagedProfileCode(code: string): boolean {
  return code.startsWith('MX-')
}

/** Label for a derived section difficulty (kept for reports). */
export function difficultyLabel(difficulty: Difficulty): string {
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1)
}
