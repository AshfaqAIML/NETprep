/**
 * Prompt 22 unit tests: the accessibility layer's pure functions —
 * WCAG contrast mathematics, the keyboard shortcut resolver, the text
 * resizing ladder and the compensatory-time snapshot parser.
 */

import { describe, expect, test } from 'bun:test'
import {
  CBT_CONTRAST_CONTRACT,
  contrastRatio,
  auditContrastContract,
} from '../../src/lib/cbt/contrast'
import {
  CBT_SHORTCUT_HELP,
  isTextEntryTarget,
  resolveCbtShortcut,
  type CbtShortcutContext,
} from '../../src/lib/cbt/keyboard'
import {
  CBT_FONT_STEPS,
  fontScaleFor,
  normalizeDisplaySettings,
  stepFont,
} from '../../src/lib/cbt/display-settings'
import { parseAppliedAccommodation } from '../../src/lib/cbt/attempt'

const FULL_CTX: CbtShortcutContext = {
  optionCount: 4,
  responseType: 'single',
  canPrevious: true,
  canNext: true,
  allowReviewMarking: true,
  canAnswer: true,
  modalOpen: false,
}

function press(
  key: string,
  overrides: Partial<CbtShortcutContext> = {},
  event: Record<string, unknown> = {},
) {
  return resolveCbtShortcut(
    { key, target: null, ...event },
    { ...FULL_CTX, ...overrides },
  )
}

describe('WCAG contrast mathematics', () => {
  test('black on white is exactly 21:1', () => {
    expect(Math.abs(contrastRatio('#000000', '#ffffff') - 21)).toBeLessThan(
      0.01,
    )
  })

  test('the ratio is symmetric in its arguments', () => {
    expect(contrastRatio('#0f172a', '#f8fafc')).toBe(
      contrastRatio('#f8fafc', '#0f172a'),
    )
  })

  test('every pair of the CBT contract passes its threshold', () => {
    for (const row of auditContrastContract()) {
      expect(row.pass).toBe(true)
    }
  })

  test('the contract covers both the standard and high-contrast scheme', () => {
    const labels = CBT_CONTRAST_CONTRACT.map((pair) => pair.label).join(' | ')
    expect(labels).toContain('High-contrast body')
    expect(labels).toContain('Not-answered palette state')
  })

  test('#rgb shorthand and rgb() literals parse to the same colour', () => {
    expect(contrastRatio('#fff', '#000000')).toBe(
      contrastRatio('#ffffff', 'rgb(0, 0, 0)'),
    )
  })
})

describe('keyboard shortcut resolver', () => {
  test('digits select options on MCQ and MSQ questions', () => {
    expect(press('1')).toEqual({ action: 'select-option', optionIndex: 0 })
    expect(press('4', { responseType: 'multiple' })).toEqual({
      action: 'select-option',
      optionIndex: 3,
    })
  })

  test('a digit beyond the option count is ignored', () => {
    expect(press('9')).toBeNull()
    expect(press('0')).toBeNull()
  })

  test('digits never fire on numerical-answer questions', () => {
    expect(press('2', { responseType: 'numeric' })).toBeNull()
  })

  test('keystrokes aimed at a text field are never hijacked', () => {
    expect(press('1', {}, { target: { tagName: 'INPUT' } })).toBeNull()
    expect(press('n', {}, { target: { tagName: 'TEXTAREA' } })).toBeNull()
    expect(press('c', {}, { target: { tagName: 'div', isContentEditable: true } })).toBeNull()
  })

  test('isTextEntryTarget recognises form controls only', () => {
    expect(isTextEntryTarget({ tagName: 'SELECT' })).toBe(true)
    expect(isTextEntryTarget({ tagName: 'BUTTON' })).toBe(false)
    expect(isTextEntryTarget(null)).toBe(false)
  })

  test('modifier combinations stay with the browser', () => {
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect(press('n', {}, modifier)).toBeNull()
    }
  })

  test('movement honours the frozen navigation configuration', () => {
    expect(press('ArrowLeft')).toEqual({ action: 'previous' })
    expect(press('ArrowLeft', { canPrevious: false })).toBeNull()
    expect(press('p')).toEqual({ action: 'previous' })
    expect(press('ArrowRight')).toEqual({ action: 'next' })
    expect(press('N', { canNext: false })).toBeNull()
  })

  test('answering keys suspend while a modal surface is open', () => {
    for (const key of ['1', 'n', 'p', 'm', 'c', 's']) {
      expect(press(key, { modalOpen: true })).toBeNull()
    }
  })

  test("'?' opens the reference even behind a modal", () => {
    expect(press('?', { modalOpen: true })).toEqual({
      action: 'shortcuts-help',
    })
  })

  test('review marking and answer editing respect their caps', () => {
    expect(press('m', { allowReviewMarking: false })).toBeNull()
    expect(press('m')).toEqual({ action: 'mark-toggle' })
    expect(press('c', { canAnswer: false })).toBeNull()
    expect(press('s', { canAnswer: false })).toBeNull()
  })

  test('every documented shortcut action exists in the resolver output space', () => {
    expect(CBT_SHORTCUT_HELP.length).toBeGreaterThanOrEqual(7)
    const actions = CBT_SHORTCUT_HELP.map((entry) => entry.action)
    for (const required of [
      'Select option',
      'Previous question',
      'Next question',
      'Save & next',
      'Mark for review',
      'Clear response',
      'Keyboard shortcuts',
    ]) {
      expect(actions).toContain(required)
    }
  })
})

describe('text resizing ladder (WCAG 1.4.4)', () => {
  test('the ladder reaches 200%', () => {
    expect(CBT_FONT_STEPS[CBT_FONT_STEPS.length - 1]).toBe(2)
    expect(fontScaleFor({ fontStepIndex: CBT_FONT_STEPS.length - 1, highContrast: false })).toBe(2)
  })

  test('stepping clamps at both ends', () => {
    const top = stepFont(
      { fontStepIndex: CBT_FONT_STEPS.length - 1, highContrast: false },
      'increase',
    )
    expect(top.fontStepIndex).toBe(CBT_FONT_STEPS.length - 1)
    const bottom = stepFont(
      { fontStepIndex: 0, highContrast: false },
      'decrease',
    )
    expect(bottom.fontStepIndex).toBe(0)
  })

  test('corrupt persisted values fall back to 100%', () => {
    expect(normalizeDisplaySettings({ fontStepIndex: -3 }).fontStepIndex).toBe(1)
    expect(normalizeDisplaySettings({ fontStepIndex: 'big' }).fontStepIndex).toBe(1)
    expect(normalizeDisplaySettings(undefined)).toEqual(
      normalizeDisplaySettings({ fontStepIndex: 1, highContrast: false }),
    )
  })
})

describe('compensatory-time snapshot parser', () => {
  test('malformed snapshots resolve to null', () => {
    expect(parseAppliedAccommodation(null)).toBeNull()
    expect(parseAppliedAccommodation(undefined)).toBeNull()
    expect(parseAppliedAccommodation('garbage' as never)).toBeNull()
    expect(parseAppliedAccommodation([] as never)).toBeNull()
    expect(
      parseAppliedAccommodation({ compensatorySec: 'x' } as never),
    ).toBeNull()
  })

  test('a valid snapshot round-trips its seconds and grants', () => {
    const parsed = parseAppliedAccommodation({
      compensatorySec: 2160,
      grants: [
        { kind: 'compensatory_time_pct', value: 20, profileFamily: 'UGC_NET' },
      ],
    })
    expect(parsed?.compensatorySec).toBe(2160)
    expect(parsed?.grants).toHaveLength(1)
    expect(parsed?.grants[0].kind).toBe('compensatory_time_pct')
  })

  test('grant entries without a numeric value are dropped', () => {
    const parsed = parseAppliedAccommodation({
      compensatorySec: 0,
      grants: [
        { kind: 'scribe' },
        { kind: 'compensatory_time_pct', value: 20, profileFamily: null },
      ],
    })
    expect(parsed?.grants).toHaveLength(1)
  })

  test('a zero snapshot without grants is null (no accommodation applied)', () => {
    expect(parseAppliedAccommodation({ compensatorySec: 0, grants: [] })).toBeNull()
  })
})
