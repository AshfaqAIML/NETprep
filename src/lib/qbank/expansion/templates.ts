/**
 * Master generation-template registry (Prompt 13).
 *
 * Collects the numeric (templates-numeric.ts), code (templates-code.ts) and
 * concept (templates-concept.ts) template families behind one typed catalog,
 * and exposes the lookup helpers the batch service and the admin catalog API
 * use. The variant strategy is NOT a template: it re-runs one of the base
 * templates against a published anchor question.
 */

import { NUMERIC_TEMPLATE_SPECS, type NumericTemplateSpec } from './templates-numeric'
import { CODE_TEMPLATE_SPECS, type CodeTemplateSpec } from './templates-code'
import { CONCEPT_TEMPLATE_SPECS, type ConceptTemplateSpec } from './templates-concept'

export type ExpansionStrategy = 'numeric' | 'code' | 'concept' | 'variant'
export type CandidateDifficulty = 'easy' | 'medium' | 'hard'
export type BatchDifficulty = CandidateDifficulty | 'mixed'
export type ExpansionFamily = 'UGC_NET' | 'GATE'
export type ExpansionResponseType = 'single' | 'numeric'
export type GateSectionTag =
  | 'general-aptitude'
  | 'engineering-mathematics'
  | 'computer-science'
  | 'data-science-ai'

/** Official-taxonomy placement for one instantiation of a template. */
export interface TemplateTopic {
  family: ExpansionFamily
  examName: 'UGC NET' | 'GATE CS & IT' | 'GATE DS & AI'
  bankCode: string
  paper: 'I' | 'II'
  /** UGC syllabus unit code (P1-U05 style); null for GATE-authored rows. */
  syllabusUnit: string | null
  /** GATE section tag; null for UGC-authored rows. */
  gateSection: GateSectionTag | null
  subject: string
  topicName: string
  subtopic: string
  marks: number
  /** Official taxonomy section id (doc 14), recorded in evidence. */
  taxonomyId: string
}

export type AnyTemplateSpec =
  | (NumericTemplateSpec & { strategy: 'numeric' })
  | (CodeTemplateSpec & { strategy: 'code' })
  | (ConceptTemplateSpec & { strategy: 'concept' })

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export const TEMPLATES: readonly AnyTemplateSpec[] = [
  ...NUMERIC_TEMPLATE_SPECS.map((spec) => ({ ...spec, strategy: 'numeric' as const })),
  ...CODE_TEMPLATE_SPECS.map((spec) => ({ ...spec, strategy: 'code' as const })),
  ...CONCEPT_TEMPLATE_SPECS.map((spec) => ({ ...spec, strategy: 'concept' as const })),
]

export function findTemplate(id: string): AnyTemplateSpec | null {
  return TEMPLATES.find((template) => template.id === id) ?? null
}

/** Resolve the topic context of a template for a target bank (step 2-4). */
export function resolveTopic(
  templateId: string,
  bankCode: string,
): TemplateTopic | null {
  const template = findTemplate(templateId)
  if (!template) return null
  return template.topics.find((topic) => topic.bankCode === bankCode) ?? null
}

/** Difficulty ramp for mixed batches (difficulty progression support). */
export function difficultyForOrdinal(
  difficulty: BatchDifficulty,
  ordinal: number,
): CandidateDifficulty {
  if (difficulty !== 'mixed') return difficulty
  const cycle: CandidateDifficulty[] = ['easy', 'medium', 'hard']
  return cycle[(ordinal - 1) % cycle.length] ?? 'medium'
}

/** Per-strategy repeat guard: how many distinct seeds may share one tier. */
export const MAX_BATCH_COUNT = 40

export interface TemplateCatalogEntry {
  id: string
  strategy: ExpansionStrategy
  title: string
  description: string
  responseTypes: readonly ExpansionResponseType[]
  minCount: number
  maxCount: number
  topics: readonly TemplateTopic[]
  anchorTags: readonly string[]
}

export function templateCatalog(): TemplateCatalogEntry[] {
  return TEMPLATES.map((template) => ({
    id: template.id,
    strategy: template.strategy,
    title: template.title,
    description: template.description,
    responseTypes: template.responseTypes,
    minCount: template.minCount,
    maxCount: template.maxCount,
    topics: template.topics,
    anchorTags: template.anchorTags,
  }))
}
