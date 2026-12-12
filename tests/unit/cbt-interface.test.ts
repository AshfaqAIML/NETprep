/**
 * Prompt 6 unit tests: configuration-driven navigation gating, the virtual
 * scientific calculator engine, and candidate display settings.
 */

import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_NAVIGATION,
  canChangeAnswer,
  canMarkForReview,
  canNavigateToQuestion,
  navigationForPaper,
  navigationForSnapshot,
  responseHasAnswer,
} from '../../src/lib/cbt/navigation'
import {
  evaluateCalculator,
  formatCalculatorValue,
  tokenize,
} from '../../src/lib/cbt/calculator-engine'
import {
  CBT_FONT_STEPS,
  DEFAULT_DISPLAY_SETTINGS,
  fontScaleFor,
  normalizeDisplaySettings,
  stepFont,
  toggleHighContrast,
} from '../../src/lib/cbt/display-settings'
import type { CbtResponse } from '../../src/lib/cbt/types'

const SECTIONS = [
  { id: 'ga', order: 1 },
  { id: 'cs', order: 2 },
  { id: 'em', order: 3 },
]

function questionRef(id: string, sectionId: string, number: number) {
  return { id, sectionId, number }
}

describe('navigation: default resolution', () => {
  test('a paper without a navigation block resolves permissive', () => {
    const navigation = navigationForPaper({})
    expect(navigation).toEqual(DEFAULT_NAVIGATION)
  })

  test('a null navigation block resolves permissive', () => {
    expect(navigationForPaper({ navigation: null }).allowBackwardNavigation).toBe(true)
  })

  test('partial blocks merge over the defaults', () => {
    const navigation = navigationForPaper({
      navigation: {
        allowBackwardNavigation: false,
        calculator: 'virtual',
        // missing everything else
      },
    })
    expect(navigation.allowBackwardNavigation).toBe(false)
    expect(navigation.calculator).toBe('virtual')
    expect(navigation.allowSectionSwitching).toBe(true)
    expect(navigation.showQuestionPalette).toBe(true)
    expect(navigation.display.fontScaling).toBe(true)
  })

  test('invalid enum values fall back to safe defaults', () => {
    const navigation = navigationForPaper({
      navigation: {
        sectionLocking: 'sideways',
        questionOrder: 'chaotic',
        calculator: 'abacus',
      },
    })
    expect(navigation.sectionLocking).toBe('none')
    expect(navigation.questionOrder).toBe('fixed')
    expect(navigation.calculator).toBe('none')
  })

  test('snapshots without a block resolve permissive (legacy attempts)', () => {
    const navigation = navigationForSnapshot({
      id: 'p',
      profileCode: 'X',
      profileVersion: '1',
      profileName: 'X',
      profileFamily: 'GATE',
      subjectName: null,
      generatedAt: '2026-01-01T00:00:00.000Z',
      sections: [],
      questions: [],
    })
    expect(navigation.autoSubmitOnExpiry).toBe(true)
  })
})

describe('navigation: question gating', () => {
  const permissive = DEFAULT_NAVIGATION

  test('permissive navigation allows any move', () => {
    const from = questionRef('q1', 'ga', 1)
    const to = questionRef('q10', 'cs', 10)
    expect(canNavigateToQuestion(permissive, SECTIONS, from, to).allowed).toBe(true)
  })

  test('forward-only configuration blocks backward moves', () => {
    const navigation = { ...permissive, allowBackwardNavigation: false }
    const from = questionRef('q5', 'ga', 5)
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q4', 'ga', 4)).denial,
    ).toBe('backward-navigation-disabled')
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q6', 'ga', 6)).allowed,
    ).toBe(true)
    // Same question is always allowed.
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q5', 'ga', 5)).allowed,
    ).toBe(true)
  })

  test('section switching can be disabled entirely', () => {
    const navigation = { ...permissive, allowSectionSwitching: false }
    const from = questionRef('q5', 'ga', 5)
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q20', 'cs', 20)).denial,
    ).toBe('section-switching-disabled')
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q6', 'ga', 6)).allowed,
    ).toBe(true)
  })

  test('sequential locking blocks returning to an earlier section', () => {
    const navigation = { ...permissive, sectionLocking: 'sequential' as const }
    const from = questionRef('q20', 'cs', 20)
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q5', 'ga', 5)).denial,
    ).toBe('section-locked')
    // Forward section moves stay allowed.
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q30', 'em', 30)).allowed,
    ).toBe(true)
    // Same section stays allowed.
    expect(
      canNavigateToQuestion(navigation, SECTIONS, from, questionRef('q21', 'cs', 21)).allowed,
    ).toBe(true)
  })

  test('null origin (start of paper) never triggers section rules', () => {
    const navigation = { ...permissive, allowSectionSwitching: false }
    expect(
      canNavigateToQuestion(navigation, SECTIONS, null, questionRef('q30', 'em', 30)).allowed,
    ).toBe(true)
  })

  test('unknown sections do not crash the decision', () => {
    const from = questionRef('q1', 'ghost', 1)
    expect(
      canNavigateToQuestion(permissive, SECTIONS, from, questionRef('q2', 'cs', 2)).allowed,
    ).toBe(true)
  })
})

describe('navigation: answer locking', () => {
  const locked = { ...DEFAULT_NAVIGATION, allowAnswerChange: false }
  const existing: CbtResponse = {
    questionId: 'q1',
    selectedOptionId: 'B',
    visited: true,
  }

  test('patches without answer material are always allowed', () => {
    expect(
      canChangeAnswer(locked, existing, { markedForReview: true }).allowed,
    ).toBe(true)
    expect(
      canChangeAnswer(locked, existing, { timeSpentSec: 42 }).allowed,
    ).toBe(true)
  })

  test('re-sending the identical answer is allowed (autosave safety)', () => {
    expect(
      canChangeAnswer(locked, existing, { selectedOptionId: 'B' }).allowed,
    ).toBe(true)
  })

  test('changing a saved answer is rejected', () => {
    const decision = canChangeAnswer(locked, existing, { selectedOptionId: 'C' })
    expect(decision.allowed).toBe(false)
    expect(decision.denial).toBe('answer-change-disabled')
  })

  test('clearing a saved answer is rejected', () => {
    expect(
      canChangeAnswer(locked, existing, { selectedOptionId: null }).allowed,
    ).toBe(false)
  })

  test('first answers stay allowed', () => {
    expect(
      canChangeAnswer(locked, null, { selectedOptionId: 'A' }).allowed,
    ).toBe(true)
  })

  test('identical MSQ combinations in any order are the same answer', () => {
    const msqExisting: CbtResponse = {
      questionId: 'q2',
      selectedOptionIds: ['A', 'C'],
      visited: true,
    }
    expect(
      canChangeAnswer(locked, msqExisting, { selectedOptionIds: ['C', 'A'] }).allowed,
    ).toBe(true)
    expect(
      canChangeAnswer(locked, msqExisting, { selectedOptionIds: ['A', 'B'] }).allowed,
    ).toBe(false)
  })

  test('numeric answers compare by value, not string form', () => {
    const numericExisting: CbtResponse = {
      questionId: 'q3',
      numericValue: '12.50',
      visited: true,
    }
    expect(
      canChangeAnswer(locked, numericExisting, { numericValue: '12.5' }).allowed,
    ).toBe(true)
    expect(
      canChangeAnswer(locked, numericExisting, { numericValue: '12.75' }).allowed,
    ).toBe(false)
  })

  test('permissive navigation never locks answers', () => {
    expect(
      canChangeAnswer(DEFAULT_NAVIGATION, existing, { selectedOptionId: 'C' }).allowed,
    ).toBe(true)
  })
})

describe('navigation: review marking', () => {
  test('setting the flag requires the capability', () => {
    const navigation = { ...DEFAULT_NAVIGATION, allowReviewMarking: false }
    expect(canMarkForReview(navigation, true)).toBe(false)
    expect(canMarkForReview(navigation, false)).toBe(true)
    expect(canMarkForReview(DEFAULT_NAVIGATION, true)).toBe(true)
  })
})

describe('navigation: response answer detection', () => {
  test('answer presence detection covers all three response types', () => {
    expect(responseHasAnswer(null)).toBe(false)
    expect(responseHasAnswer({ questionId: 'q', visited: true })).toBe(false)
    expect(responseHasAnswer({ questionId: 'q', selectedOptionId: 'A' })).toBe(true)
    expect(responseHasAnswer({ questionId: 'q', selectedOptionIds: ['A'] })).toBe(true)
    expect(responseHasAnswer({ questionId: 'q', selectedOptionIds: [] })).toBe(false)
    expect(responseHasAnswer({ questionId: 'q', numericValue: '5' })).toBe(true)
    expect(responseHasAnswer({ questionId: 'q', numericValue: null })).toBe(false)
  })
})

describe('calculator engine', () => {
  test('basic arithmetic with precedence', () => {
    expect(evaluateCalculator('2+3*4').value).toBe(14)
    expect(evaluateCalculator('(2+3)*4').value).toBe(20)
    expect(evaluateCalculator('10/4').value).toBe(2.5)
    expect(evaluateCalculator('2^10').value).toBe(1024)
  })

  test('unary minus', () => {
    expect(evaluateCalculator('-5+3').value).toBe(-2)
    expect(evaluateCalculator('2*-3').value).toBe(-6)
    expect(evaluateCalculator('-(2+3)').value).toBe(-5)
    // Mathematical convention: unary minus binds looser than power.
    expect(evaluateCalculator('-2^2').value).toBe(-4)
    expect(evaluateCalculator('-(-5)').value).toBe(5)
    expect(evaluateCalculator('+5').value).toBe(5)
  })

  test('trigonometry in degrees', () => {
    expect(evaluateCalculator('sin(0)').value).toBe(0)
    expect(evaluateCalculator('cos(60)').value).toBe(0.5)
    expect(evaluateCalculator('tan(45)').value).toBe(1)
    expect(evaluateCalculator('asin(0.5)').value).toBe(30)
  })

  test('trigonometry in radians', () => {
    expect(evaluateCalculator('sin(pi/2)', 'rad').value).toBe(1)
    expect(evaluateCalculator('cos(pi)', 'rad').value).toBe(-1)
    expect(evaluateCalculator('atan(1)', 'rad').value).toBeCloseTo(Math.PI / 4, 10)
  })

  test('logarithms reject non-positive values', () => {
    expect(evaluateCalculator('ln(e)').value).toBe(1)
    expect(evaluateCalculator('log(1000)').value).toBe(3)
    expect(evaluateCalculator('ln(0)').ok).toBe(false)
    expect(evaluateCalculator('log(-5)').ok).toBe(false)
  })

  test('exponentials and powers', () => {
    expect(evaluateCalculator('exp(1)').value).toBeCloseTo(Math.E, 10)
    expect(evaluateCalculator('tenpow(3)').value).toBe(1000)
    expect(evaluateCalculator('sqrt(81)').value).toBe(9)
  })

  test('postfix operators: factorial and percent', () => {
    expect(evaluateCalculator('5!').value).toBe(120)
    expect(evaluateCalculator('0!').value).toBe(1)
    expect(evaluateCalculator('50%').value).toBe(0.5)
    expect(evaluateCalculator('200*10%').value).toBe(20)
    expect(evaluateCalculator('5.5!').ok).toBe(false)
    expect(evaluateCalculator('(-1)!').ok).toBe(false)
    expect(evaluateCalculator('200!').ok).toBe(false)
  })

  test('domain errors are typed, never exceptions', () => {
    expect(evaluateCalculator('sqrt(-4)').ok).toBe(false)
    expect(evaluateCalculator('1/0').ok).toBe(false)
    expect(evaluateCalculator('tan(90)').ok).toBe(false)
    expect(evaluateCalculator('asin(2)').ok).toBe(false)
  })

  test('malformed input is rejected (no eval path exists)', () => {
    expect(evaluateCalculator('').ok).toBe(false)
    expect(evaluateCalculator('2+').ok).toBe(false)
    expect(evaluateCalculator('(2+3').ok).toBe(false)
    expect(evaluateCalculator('2+3)').ok).toBe(false)
    expect(evaluateCalculator('alert(1)').ok).toBe(false)
    expect(evaluateCalculator('process.exit(1)').ok).toBe(false)
    expect(evaluateCalculator('2..5').ok).toBe(false)
  })

  test('the tokenizer refuses unknown characters', () => {
    const tokens = tokenize('2#3')
    expect('error' in tokens).toBe(true)
  })

  test('nested expressions evaluate inside-out', () => {
    expect(evaluateCalculator('sqrt(3^2+4^2)').value).toBe(5)
    expect(evaluateCalculator('sin(cos(0))').value).toBeCloseTo(Math.sin(Math.PI / 180 * 1), 10)
  })

  test('results are finite and formatted', () => {
    const huge = evaluateCalculator('tenpow(11)^4')
    expect(huge.ok).toBe(true)
    expect(formatCalculatorValue(huge.value)).toContain('e')
    expect(formatCalculatorValue(0)).toBe('0')
    expect(formatCalculatorValue(2.5)).toBe('2.5')
    expect(formatCalculatorValue(1 / 3)).toBe('0.3333333333')
  })

  test('extremely long expressions are refused', () => {
    expect(evaluateCalculator('1+'.repeat(200) + '1').ok).toBe(false)
  })
})

describe('display settings', () => {
  test('default settings are neutral', () => {
    expect(DEFAULT_DISPLAY_SETTINGS.fontStepIndex).toBe(1)
    expect(DEFAULT_DISPLAY_SETTINGS.highContrast).toBe(false)
    expect(fontScaleFor(DEFAULT_DISPLAY_SETTINGS)).toBe(1)
  })

  test('stepping is clamped to the offered range', () => {
    let settings = { ...DEFAULT_DISPLAY_SETTINGS, fontStepIndex: 0 }
    settings = stepFont(settings, 'decrease')
    expect(settings.fontStepIndex).toBe(0)
    settings = { ...DEFAULT_DISPLAY_SETTINGS, fontStepIndex: CBT_FONT_STEPS.length - 1 }
    settings = stepFont(settings, 'increase')
    expect(settings.fontStepIndex).toBe(CBT_FONT_STEPS.length - 1)
  })

  test('every step increases the scale', () => {
    for (let index = 1; index < CBT_FONT_STEPS.length; index += 1) {
      expect(CBT_FONT_STEPS[index]).toBeGreaterThan(CBT_FONT_STEPS[index - 1])
    }
  })

  test('high contrast toggles', () => {
    expect(toggleHighContrast(DEFAULT_DISPLAY_SETTINGS).highContrast).toBe(true)
    expect(
      toggleHighContrast({ ...DEFAULT_DISPLAY_SETTINGS, highContrast: true }).highContrast,
    ).toBe(false)
  })

  test('stored settings are normalized against tampering', () => {
    expect(normalizeDisplaySettings({ fontStepIndex: 99 }).fontStepIndex).toBe(1)
    expect(normalizeDisplaySettings({ fontStepIndex: 2.5 }).fontStepIndex).toBe(1)
    expect(normalizeDisplaySettings({ fontStepIndex: 3, highContrast: true })).toEqual({
      fontStepIndex: 3,
      highContrast: true,
    })
    expect(normalizeDisplaySettings('garbage')).toEqual(DEFAULT_DISPLAY_SETTINGS)
  })
})
