/**
 * Result-release policy for managed examinations (Prompt 14).
 *
 * Kept dependency-free (database + date math only) so the attempt lifecycle
 * can enforce it without importing the exam-builder service: the result
 * endpoint, the admin release action and the candidate cards all read the
 * same three fields and agree on the answer.
 *
 *   auto      — released as soon as the attempt is submitted (default)
 *   manual    — withheld until an administrator releases the batch
 *   scheduled — withheld until the configured instant
 */

export interface ResultReleaseConfig {
  title: string
  resultRelease: string // auto | manual | scheduled
  resultReleaseAt: Date | null
  resultsReleasedAt: Date | null
}

export type ResultReleaseState =
  | { released: true }
  | { released: false; reason: 'manual_pending' | 'scheduled_pending'; availableAt: Date | null }

export function resultReleaseState(
  exam: ResultReleaseConfig,
  now: Date = new Date(),
): ResultReleaseState {
  if (exam.resultRelease === 'manual') {
    return exam.resultsReleasedAt && exam.resultsReleasedAt <= now
      ? { released: true }
      : { released: false, reason: 'manual_pending', availableAt: null }
  }
  if (exam.resultRelease === 'scheduled') {
    const at = exam.resultReleaseAt
    if (at && at <= now) return { released: true }
    return { released: false, reason: 'scheduled_pending', availableAt: at }
  }
  return { released: true }
}

/** Narrow predicate used by the attempt result gate. */
export function isResultReleased(
  exam: ResultReleaseConfig,
  now: Date = new Date(),
): boolean {
  return resultReleaseState(exam, now).released
}

/** Candidate-facing explanation for a withheld result. */
export function resultPendingMessage(
  exam: ResultReleaseConfig,
  now: Date = new Date(),
): string {
  const state = resultReleaseState(exam, now)
  if (state.released) return `Results for ${exam.title} have been released`
  if (state.reason === 'scheduled_pending' && state.availableAt) {
    return `Results for ${exam.title} will be released on ${state.availableAt.toISOString()}`
  }
  return `Results for ${exam.title} are awaiting the administrator's release`
}
