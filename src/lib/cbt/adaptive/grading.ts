/**
 * Formative grading for adaptive practice items (Prompt 25).
 *
 * This is NOT official examination marking: practice exists to teach, so the
 * outcome vocabulary matches the CBT review (correct / partial / incorrect)
 * while marks are display-only. The graded key always comes from the live
 * verified bank row — practice never overrides a verified answer key, and
 * nothing here writes to the Question table.
 */

import type { Question } from '@prisma/client'

export interface PracticeResponse {
  selectedOptionId?: string | null
  selectedOptionIds?: string[] | null
  numericValue?: string | number | null
}

export interface PracticeGrade {
  outcome: 'correct' | 'partial' | 'incorrect'
  correctAnswerDisplay: string
  marksAwarded: number
}

/** Option list for delivery — blank option columns are skipped (NAT rows). */
export function questionOptions(row: Question): Array<{ id: string; text: string }> {
  const entries: Array<[string, string | null]> = [
    ['A', row.optionA],
    ['B', row.optionB],
    ['C', row.optionC],
    ['D', row.optionD],
  ]
  return entries
    .filter(([, text]) => text != null && text.trim().length > 0)
    .map(([id, text]) => ({ id, text: text as string }))
}

/** Parse the verified MSQ key: JSON array first, comma-joined mirror second. */
export function correctOptionSet(row: Question): Set<string> {
  if (row.responseType === 'multiple') {
    let parsed: string[] | null = null
    try {
      const raw = JSON.parse(row.correctOptions ?? '[]')
      if (Array.isArray(raw)) parsed = raw.map((value) => String(value).trim().toUpperCase())
    } catch {
      parsed = null
    }
    const source =
      parsed != null && parsed.length > 0
        ? parsed
        : (row.correctAnswer ?? '')
            .split(',')
            .map((value) => value.trim().toUpperCase())
            .filter(Boolean)
    return new Set(source)
  }
  return new Set(
    (row.correctAnswer ?? '')
      .split(',')
      .map((value) => value.trim().toUpperCase())
      .filter(Boolean),
  )
}

function optionText(row: Question, id: string): string {
  const map: Record<string, string | null> = {
    A: row.optionA,
    B: row.optionB,
    C: row.optionC,
    D: row.optionD,
  }
  return (map[id] ?? '').trim()
}

/** Human-readable verified key, revealed only after an answer is committed. */
export function correctAnswerDisplay(row: Question): string {
  if (row.responseType === 'numeric') {
    const value = row.numericAnswer
    const tolerance =
      row.numericTolerance != null && row.numericTolerance > 0
        ? ` (±${row.numericTolerance}${row.numericToleranceMode === 'relative' ? '%' : ''})`
        : ''
    return `Verified answer: ${value}${tolerance}`
  }
  const keys = Array.from(correctOptionSet(row)).sort()
  if (row.responseType === 'multiple') {
    return `Correct options: ${keys.join(', ')}`
  }
  const key = keys[0] ?? '—'
  const text = optionText(row, key)
  return text ? `Option ${key} — ${text}` : `Option ${key}`
}

/**
 * Grade one committed practice answer against the verified key.
 *
 *   single   — exact option match
 *   multiple — full set = correct; non-empty subset with no wrong pick =
 *              partial; anything else = incorrect
 *   numeric  — inside the row's tolerance window (absolute or relative)
 */
export function gradePracticeItem(
  row: Question,
  response: PracticeResponse,
): PracticeGrade {
  const marks = row.marks ?? 2
  let outcome: PracticeGrade['outcome'] = 'incorrect'

  if (row.responseType === 'multiple') {
    const correct = correctOptionSet(row)
    const selected = new Set(
      (response.selectedOptionIds ?? [])
        .map((value) => String(value).trim().toUpperCase())
        .filter(Boolean),
    )
    const hasWrongPick = Array.from(selected).some((id) => !correct.has(id))
    if (selected.size === 0 || hasWrongPick) {
      outcome = 'incorrect'
    } else if (selected.size === correct.size) {
      outcome = 'correct'
    } else {
      outcome = 'partial'
    }
  } else if (row.responseType === 'numeric') {
    const key = row.numericAnswer
    const value = Number(response.numericValue)
    if (key != null && Number.isFinite(value)) {
      const tolerance = row.numericTolerance ?? 0
      const mode = row.numericToleranceMode ?? 'absolute'
      const distance = Math.abs(value - key)
      if (mode === 'relative') {
        const allowed = (Math.abs(key) * tolerance) / 100
        outcome = distance <= allowed ? 'correct' : 'incorrect'
      } else {
        outcome = distance <= tolerance ? 'correct' : 'incorrect'
      }
    } else {
      outcome = 'incorrect'
    }
  } else {
    const correct = (row.correctAnswer ?? '').trim().toUpperCase()
    const selected = (response.selectedOptionId ?? '').trim().toUpperCase()
    outcome = correct !== '' && selected === correct ? 'correct' : 'incorrect'
  }

  return {
    outcome,
    correctAnswerDisplay: correctAnswerDisplay(row),
    marksAwarded:
      outcome === 'correct' ? marks : outcome === 'partial' ? Math.round(marks / 2) : 0,
  }
}
