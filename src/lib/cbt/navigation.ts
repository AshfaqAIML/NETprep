/**
 * Configuration-driven navigation and answer-state gating for the CBT
 * candidate interface (Prompt 6).
 *
 * The examination profile's `navigation` block is the single source of truth
 * for what the candidate interface may do. It is frozen into the paper
 * snapshot when the attempt starts, delivered to the browser inside the
 * sanitized paper, and enforced again server-side inside `saveAttempt`.
 *
 * Nothing in this module knows about a specific exam family: UGC NET and
 * GATE differ only through their configuration (the Prompt 5 governing
 * constraint, extended to the interface).
 *
 * Rule mapping (verification register, docs/cbt/13-…register.md):
 * - UG-18…UG-26 — palette navigation, the five response states, "Save &
 *   Next" / "Clear Response" / "Mark for Review & Next" semantics, and the
 *   server-set clock that ends the test automatically.
 * - GC-14 — the on-screen virtual scientific calculator (GATE profiles
 *   configure `calculator: 'virtual'`).
 * - GC-13-style entry/auto-termination — `autoSubmitOnExpiry` mirrors the
 *   published auto-termination behaviour at timer zero.
 *
 * Papers stored before Prompt 6 carry no `navigation` block; every helper
 * below falls back to the permissive `DEFAULT_NAVIGATION` so legacy attempts
 * keep working unchanged.
 */

import type {
  CbtPaperSnapshot,
  CbtResponse,
  CbtSanitizedPaper,
} from './types'

/**
 * Client-safe view of the profile `NavigationConfig` plus the interface
 * capabilities the profile's accessibility policy announces. Contains no
 * answer material, so it can be delivered with the sanitized paper.
 */
export interface CbtNavigationInfo {
  allowBackwardNavigation: boolean
  allowSectionSwitching: boolean
  allowReviewMarking: boolean
  allowAnswerChange: boolean
  autoSubmitOnExpiry: boolean
  sectionLocking: 'none' | 'sequential'
  showQuestionPalette: boolean
  showSectionTimer: boolean
  questionOrder: 'fixed' | 'randomized'
  optionOrder: 'fixed' | 'randomized'
  calculator: 'none' | 'virtual'
  /** Display settings the accessibility policy allows the candidate to use. */
  display: {
    fontScaling: boolean
    highContrast: boolean
  }
}

/** Permissive defaults for snapshots stored before Prompt 6. */
export const DEFAULT_NAVIGATION: CbtNavigationInfo = {
  allowBackwardNavigation: true,
  allowSectionSwitching: true,
  allowReviewMarking: true,
  allowAnswerChange: true,
  autoSubmitOnExpiry: true,
  sectionLocking: 'none',
  showQuestionPalette: true,
  showSectionTimer: false,
  questionOrder: 'fixed',
  optionOrder: 'fixed',
  calculator: 'none',
  display: { fontScaling: true, highContrast: true },
}

/**
 * Resolve the effective navigation configuration for a delivered paper.
 * Missing or partial blocks (legacy snapshots) merge over the permissive
 * defaults so old attempts behave exactly as they did when they were taken.
 */
export function navigationForPaper(
  paper: { navigation?: unknown },
): CbtNavigationInfo {
  const incoming = paper.navigation
  if (!incoming || typeof incoming !== 'object') return { ...DEFAULT_NAVIGATION }
  const raw = incoming as Partial<CbtNavigationInfo>
  return {
    allowBackwardNavigation:
      typeof raw.allowBackwardNavigation === 'boolean'
        ? raw.allowBackwardNavigation
        : DEFAULT_NAVIGATION.allowBackwardNavigation,
    allowSectionSwitching:
      typeof raw.allowSectionSwitching === 'boolean'
        ? raw.allowSectionSwitching
        : DEFAULT_NAVIGATION.allowSectionSwitching,
    allowReviewMarking:
      typeof raw.allowReviewMarking === 'boolean'
        ? raw.allowReviewMarking
        : DEFAULT_NAVIGATION.allowReviewMarking,
    allowAnswerChange:
      typeof raw.allowAnswerChange === 'boolean'
        ? raw.allowAnswerChange
        : DEFAULT_NAVIGATION.allowAnswerChange,
    autoSubmitOnExpiry:
      typeof raw.autoSubmitOnExpiry === 'boolean'
        ? raw.autoSubmitOnExpiry
        : DEFAULT_NAVIGATION.autoSubmitOnExpiry,
    sectionLocking:
      raw.sectionLocking === 'sequential' ? 'sequential' : 'none',
    showQuestionPalette:
      typeof raw.showQuestionPalette === 'boolean'
        ? raw.showQuestionPalette
        : DEFAULT_NAVIGATION.showQuestionPalette,
    showSectionTimer:
      typeof raw.showSectionTimer === 'boolean'
        ? raw.showSectionTimer
        : DEFAULT_NAVIGATION.showSectionTimer,
    questionOrder:
      raw.questionOrder === 'randomized' ? 'randomized' : 'fixed',
    optionOrder: raw.optionOrder === 'randomized' ? 'randomized' : 'fixed',
    calculator: raw.calculator === 'virtual' ? 'virtual' : 'none',
    display: {
      fontScaling:
        raw.display?.fontScaling === false ? false : DEFAULT_NAVIGATION.display.fontScaling,
      highContrast:
        raw.display?.highContrast === false ? false : DEFAULT_NAVIGATION.display.highContrast,
    },
  }
}

/** A response carries answer material when any answer field is present. */
export function responseHasAnswer(response: CbtResponse | null | undefined): boolean {
  if (!response) return false
  return (
    (response.selectedOptionId ?? null) !== null ||
    (response.selectedOptionIds?.length ?? 0) > 0 ||
    (response.numericValue ?? null) !== null
  )
}

export interface NavigationQuestionRef {
  id: string
  sectionId: string
  /** 1-based position of the question inside the delivered paper. */
  number: number
}

export interface NavigationSectionRef {
  id: string
  /** 1-based leaf-section order inside the delivered paper. */
  order: number
}

export type NavigationDenial =
  | 'backward-navigation-disabled'
  | 'section-switching-disabled'
  | 'section-locked'
  | 'answer-change-disabled'

export interface NavigationDecision {
  allowed: boolean
  denial?: NavigationDenial
}

/**
 * May the candidate move the position pointer from one question to another?
 *
 * `from` may be null (nothing visited yet — the start of the paper). The
 * decision uses the paper's own ordering, so it is identical in the browser
 * and in `saveAttempt`.
 */
export function canNavigateToQuestion(
  navigation: CbtNavigationInfo,
  sections: NavigationSectionRef[],
  from: NavigationQuestionRef | null,
  to: NavigationQuestionRef,
): NavigationDecision {
  const fromSectionOrder = from ? sectionOrderFor(sections, from.sectionId) : null
  const toSectionOrder = sectionOrderFor(sections, to.sectionId)

  if (from && fromSectionOrder !== null && toSectionOrder !== null) {
    if (from.sectionId !== to.sectionId) {
      if (!navigation.allowSectionSwitching) {
        return { allowed: false, denial: 'section-switching-disabled' }
      }
      if (
        navigation.sectionLocking === 'sequential' &&
        toSectionOrder < fromSectionOrder
      ) {
        return { allowed: false, denial: 'section-locked' }
      }
    }
    if (
      !navigation.allowBackwardNavigation &&
      from.number > to.number
    ) {
      return { allowed: false, denial: 'backward-navigation-disabled' }
    }
  }

  return { allowed: true }
}

/**
 * May an answer patch change the already-saved answer material for a
 * question? Patches that only touch `markedForReview`, `visited` or
 * `timeSpentSec` are always permitted, and re-sending the identical answer
 * material is permitted too, so autosave heartbeats never fail under a
 * locked configuration. Only a genuinely different answer is rejected.
 */
export function canChangeAnswer(
  navigation: CbtNavigationInfo,
  existing: CbtResponse | null | undefined,
  incoming: { selectedOptionId?: unknown; selectedOptionIds?: unknown; numericValue?: unknown },
): NavigationDecision {
  if (navigation.allowAnswerChange) return { allowed: true }
  if (!responseHasAnswer(existing)) return { allowed: true }
  if (!carriesAnswerMaterial(incoming)) return { allowed: true }
  if (sameAnswerMaterial(existing, incoming)) return { allowed: true }
  return { allowed: false, denial: 'answer-change-disabled' }
}

function carriesAnswerMaterial(
  incoming: { selectedOptionId?: unknown; selectedOptionIds?: unknown; numericValue?: unknown },
): boolean {
  return (
    'selectedOptionId' in incoming ||
    'selectedOptionIds' in incoming ||
    'numericValue' in incoming
  )
}

function normalizedNumeric(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null
  const text = typeof raw === 'number' ? String(raw) : String(raw).trim()
  return text === '' ? null : text
}

function sameAnswerMaterial(
  existing: CbtResponse | null | undefined,
  incoming: { selectedOptionId?: unknown; selectedOptionIds?: unknown; numericValue?: unknown },
): boolean {
  if (!existing) return false
  if ('selectedOptionId' in incoming) {
    if ((incoming.selectedOptionId ?? null) !== (existing.selectedOptionId ?? null)) {
      return false
    }
  }
  if ('selectedOptionIds' in incoming) {
    const incomingIds = Array.isArray(incoming.selectedOptionIds)
      ? (incoming.selectedOptionIds as string[]).slice().sort()
      : null
    const existingIds = existing.selectedOptionIds?.slice().sort() ?? null
    const same =
      (incomingIds === null && existingIds === null) ||
      (incomingIds !== null &&
        existingIds !== null &&
        incomingIds.length === existingIds.length &&
        incomingIds.every((id, index) => id === existingIds[index]))
    if (!same) return false
  }
  if ('numericValue' in incoming) {
    const incomingText = normalizedNumeric(incoming.numericValue)
    const existingText = normalizedNumeric(existing.numericValue)
    if (incomingText === null || existingText === null) {
      if (incomingText !== existingText) return false
    } else if (Number(incomingText) !== Number(existingText)) {
      return false
    }
  }
  return true
}

/**
 * May the candidate set the review flag? Profiles that do not offer review
 * marking reject `markedForReview: true` patches server-side.
 */
export function canMarkForReview(
  navigation: CbtNavigationInfo,
  marked: boolean,
): boolean {
  return navigation.allowReviewMarking || marked !== true
}

function sectionOrderFor(
  sections: NavigationSectionRef[],
  sectionId: string,
): number | null {
  return sections.find((section) => section.id === sectionId)?.order ?? null
}

/** Section references (id + order) for a delivered paper. */
export function sectionRefsForPaper(paper: CbtSanitizedPaper): NavigationSectionRef[] {
  return paper.sections.map((section) => ({ id: section.id, order: section.order }))
}

/** Question references (id + section + number) for a delivered paper. */
export function questionRefsForPaper(
  paper: CbtSanitizedPaper,
): NavigationQuestionRef[] {
  return paper.questions.map((question) => ({
    id: question.id,
    sectionId: question.sectionId,
    number: question.number,
  }))
}

/**
 * Resolve the navigation block of a stored snapshot for server-side
 * enforcement. Snapshots frozen before Prompt 6 have no block and default
 * permissive.
 */
export function navigationForSnapshot(snapshot: CbtPaperSnapshot): CbtNavigationInfo {
  return navigationForPaper({
    navigation: (snapshot as { navigation?: unknown }).navigation,
  })
}
