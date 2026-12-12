/**
 * Content availability for each CBT profile (Prompt 5: configuration-driven).
 *
 * Availability is derived from the deliverable pool, not from a hard-coded
 * "enabled" flag. A profile becomes startable exactly when enough valid,
 * answer-keyed questions exist to assemble its paper.
 *
 * The requirements are derived from the profile's own section configuration —
 * never from the exam family or profile code:
 *
 * - a leaf section with `selection.topicIds` reports one requirement per
 *   topic (the section's question count split evenly across topics);
 * - every other leaf section reports one requirement from its pool
 *   (`selection.poolKey`) with its official or planned question count;
 * - sectional-practice profiles are recognised by `metadata.practiceUnit`.
 */

import { getLeafSections } from '../exam/blueprint'
import { ugcUnitByCode } from '../exam/ugc-units'
import type { ExamProfile, ExamSection } from '../exam/types'
import type { CbtPoolStats } from './question-pool'
import type { CbtContentRequirement } from './types'

export interface CbtAvailabilityResult {
  available: boolean
  requirements: CbtContentRequirement[]
  note?: string
}

function requirement(
  label: string,
  required: number,
  available: number,
): CbtContentRequirement {
  return { label, required, available, unit: 'questions' }
}

/**
 * Section question count as far as availability is concerned: the official
 * count when fixed, otherwise the declared plan for marks-fixed components.
 */
function sectionRequirementCount(section: ExamSection): number | null {
  return section.questionCount ?? section.selection?.plannedCount ?? null
}

function topicLabel(section: ExamSection, topicId: string): string {
  const unit = ugcUnitByCode(topicId)
  if (unit) {
    return `Unit ${unit.order} — ${unit.shortName} (${unit.code})`
  }
  return `${section.name} — ${topicId}`
}

function requirementsForSection(
  section: ExamSection,
  stats: CbtPoolStats,
): CbtContentRequirement[] {
  const topicIds = section.selection?.topicIds ?? []
  if (topicIds.length > 0 && section.questionCount !== null) {
    const perTopic = section.questionCount / topicIds.length
    if (Number.isInteger(perTopic)) {
      return topicIds.map((topicId) =>
        requirement(
          topicLabel(section, topicId),
          perTopic,
          stats.unitSingleCounts[topicId] ?? 0,
        ),
      )
    }
  }

  const count = sectionRequirementCount(section)
  if (count === null) {
    return [
      requirement(
        `${section.name} questions`,
        section.marks,
        stats.totalDeliverable,
      ),
    ]
  }
  const poolKey = section.selection?.poolKey ?? section.id
  const available = stats.poolCounts[poolKey] ?? stats.totalDeliverable
  return [requirement(`${section.name} questions`, count, available)]
}

export function requirementsForProfile(
  profile: ExamProfile,
  stats: CbtPoolStats,
): CbtContentRequirement[] {
  const practiceUnitCode =
    typeof profile.metadata?.practiceUnit === 'string'
      ? profile.metadata.practiceUnit
      : null
  const practiceUnit = ugcUnitByCode(practiceUnitCode)
  if (practiceUnit) {
    return [
      requirement(
        `Unit ${practiceUnit.code} — ${practiceUnit.shortName}`,
        // Sectional practice draws the unit's full share of the official paper.
        profile.totalQuestions,
        stats.unitSingleCounts[practiceUnit.code] ?? 0,
      ),
    ]
  }

  return getLeafSections(profile).flatMap((node) =>
    requirementsForSection(node.section, stats),
  )
}

export function availabilityForProfile(
  profile: ExamProfile,
  stats: CbtPoolStats,
): CbtAvailabilityResult {
  const requirements = requirementsForProfile(profile, stats)
  const missing = requirements.filter((item) => item.available < item.required)
  const available = missing.length === 0

  // Content-readiness notes come from the profile's metadata so the engine
  // never branches on a specific examination.
  const note: string | undefined = available
    ? undefined
    : typeof profile.metadata?.availabilityNote === 'string'
      ? profile.metadata.availabilityNote
      : `Content in preparation: ${missing
          .map((item) => `${item.label} (${item.available}/${item.required})`)
          .join(', ')}.`

  return { available, requirements, ...(note ? { note } : {}) }
}
