/**
 * CBT keyboard navigation (Prompt 22 — accessibility and inclusive design).
 *
 * The official computer-based examination interfaces are operable end-to-end
 * from the keyboard: candidates pick options with number keys, move through
 * the paper with arrow keys or N/P, mark questions for review with M and
 * clear an answer with C. This module is the single source of truth for that
 * mapping — a pure resolver the runner feeds with its live interface state.
 *
 * Design rules (WCAG 2.2 AA):
 *  - every action is also available as a visible button, the keys are only an
 *    accelerator — no functionality is keyboard-only;
 *  - shortcuts are suspended while any modal is open (dialogs manage their
 *    own keys, including Escape) and on read-only mirroring tabs;
 *  - keystrokes aimed at a text field (the numerical-answer input) are never
 *    hijacked, so typing "1.25" does not select option 1;
 *  - combinations with Ctrl/Cmd/Alt are left for browser and assistive
 *    technology commands.
 */

import type { ResponseType } from '@/lib/exam/types'

export type CbtShortcutAction =
  | 'select-option'
  | 'previous'
  | 'next'
  | 'mark-toggle'
  | 'clear-response'
  | 'save-next'
  | 'shortcuts-help'

export interface CbtShortcut {
  action: CbtShortcutAction
  /** 0-based index of the chosen option (select-option only). */
  optionIndex?: number
}

/**
 * Live interface state the resolver needs. The runner refreshes this from its
 * own state on every render; the resolver never reads the DOM.
 */
export interface CbtShortcutContext {
  /** Options on the current question (MCQ/MSQ). */
  optionCount: number
  responseType: ResponseType
  /** Backward/forward movement allowed from the current position. */
  canPrevious: boolean
  canNext: boolean
  /** Frozen paper configuration caps. */
  allowReviewMarking: boolean
  /** Answer editing allowed at all right now (not locked / not read-only). */
  canAnswer: boolean
  /** Any dialog, sheet or the calculator is open, or the tab is a mirror. */
  modalOpen: boolean
}

/** Minimal event shape — accepts real KeyboardEvents in the browser and
 *  plain objects in tests. */
export interface CbtKeyboardEventLike {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  target?: unknown
}

/** True when the event's target is a text-entry control. */
export function isTextEntryTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false
  const element = target as {
    tagName?: string
    isContentEditable?: boolean
  }
  const tag = (element.tagName ?? '').toUpperCase()
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    element.isContentEditable === true
  )
}

/**
 * Map one keystroke to a runner action, or `null` when the key is not a
 * shortcut in the current context.
 */
export function resolveCbtShortcut(
  event: CbtKeyboardEventLike,
  context: CbtShortcutContext,
): CbtShortcut | null {
  // Modifiers belong to the browser / assistive technology.
  if (event.ctrlKey || event.metaKey || event.altKey) return null

  // Keystrokes aimed at a form control stay with that control.
  if (isTextEntryTarget(event.target)) return null

  const key = event.key

  // '?' opens the shortcut reference — always available, even while
  // answering is locked.
  if (key === '?') return { action: 'shortcuts-help' }

  // Suspended while any modal surface owns the keyboard, and on read-only
  // mirroring tabs.
  if (context.modalOpen) return null

  // Movement.
  if (key === 'ArrowLeft' || key === 'p' || key === 'P') {
    return context.canPrevious ? { action: 'previous' } : null
  }
  if (key === 'ArrowRight' || key === 'n' || key === 'N') {
    return context.canNext ? { action: 'next' } : null
  }

  // Answering accelerators require an editable answer state.
  if (!context.canAnswer) return null

  if (key === 'm' || key === 'M') {
    return context.allowReviewMarking ? { action: 'mark-toggle' } : null
  }
  if (key === 'c' || key === 'C') {
    return { action: 'clear-response' }
  }
  if (key === 's' || key === 'S') {
    // Save & Next also works on the last question (it flushes the save and
    // announces the position), mirroring the visible button.
    return { action: 'save-next' }
  }

  // Number keys pick options on MCQ/MSQ questions only.
  if (context.responseType === 'single' || context.responseType === 'multiple') {
    const digit = Number.parseInt(key, 10)
    if (Number.isInteger(digit) && key.length === 1 && digit >= 1) {
      const index = digit - 1
      if (index < context.optionCount) {
        return { action: 'select-option', optionIndex: index }
      }
    }
  }

  return null
}

/** One row of the in-exam shortcut reference dialog. */
export interface CbtShortcutHelpEntry {
  /** Keycap(s) shown in the dialog. */
  keys: string[]
  action: string
  description: string
}

export const CBT_SHORTCUT_HELP: readonly CbtShortcutHelpEntry[] = [
  {
    keys: ['1', '…', '9'],
    action: 'Select option',
    description:
      'Choose the option with that number. On multiple-selection questions the key toggles the option on or off.',
  },
  {
    keys: ['←', 'P'],
    action: 'Previous question',
    description:
      'Move back one question. Works only when the examination allows backward navigation.',
  },
  {
    keys: ['→', 'N'],
    action: 'Next question',
    description: 'Move forward one question.',
  },
  {
    keys: ['S'],
    action: 'Save & next',
    description:
      'Save the current answer and move to the next question.',
  },
  {
    keys: ['M'],
    action: 'Mark for review',
    description:
      'Toggle the review flag on the current question. Works only when the examination allows review marking.',
  },
  {
    keys: ['C'],
    action: 'Clear response',
    description:
      'Remove the saved answer for the current question, if the examination allows it.',
  },
  {
    keys: ['?'],
    action: 'Keyboard shortcuts',
    description: 'Open this shortcut reference.',
  },
] as const
