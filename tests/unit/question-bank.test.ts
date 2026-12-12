/**
 * Marking-scheme conformance tests (verification register UG-15 / GC-26).
 *
 * Run: bun test tests/unit/question-bank.test.ts
 *
 * The verification register (docs/cbt/13) records the official
 * dropped-question policy of each authority:
 *
 * - UGC-NET December 2026 Information Bulletin, Ch 3.5 item 6(c) (UG-15,
 *   VERIFIED): questions officially dropped as wrong/none-correct award
 *   marks **only to candidates who attempted them** -> `award-attempted`.
 * - GATE 2027 publishes no dropped-question policy (GC-26); NETPrep's
 *   explicitly-labelled platform policy is `award-all`.
 */

import { describe, expect, test } from 'bun:test'
import {
  GATE_CS_2027,
  GATE_DA_2027,
  UGC_NET_DEC_2026,
  UGC_NET_DEC_2026_P1,
  UGC_NET_DEC_2026_P2_CS,
  UGC_UNIT_PRACTICE_PROFILES,
} from '../../src/lib/exam/profiles/index.ts'
import { scoreExam } from '../../src/lib/exam/index.ts'
import type { ExamProfile } from '../../src/lib/exam/types.ts'

describe('dropped-question marking conformance', () => {
  test('every UGC NET profile awards dropped questions to attempting candidates only (UG-15)', () => {
    const ugcProfiles: readonly ExamProfile[] = [
      UGC_NET_DEC_2026,
      UGC_NET_DEC_2026_P1,
      UGC_NET_DEC_2026_P2_CS,
      ...UGC_UNIT_PRACTICE_PROFILES,
    ]
    for (const profile of ugcProfiles) {
      expect(profile.marking.droppedQuestion).toBe('award-attempted')
    }
  })

  test('GATE profiles keep the explicitly-labelled platform policy (GC-26)', () => {
    for (const profile of [GATE_CS_2027, GATE_DA_2027]) {
      expect(profile.marking.droppedQuestion).toBe('award-all')
    }
  })

  test('the scoring engine honours award-attempted: unanswered dropped questions score zero', () => {
    const profile = UGC_NET_DEC_2026_P1
    const questions = [
      {
        id: 'attempted-correct',
        sectionId: 'paper-1',
        responseType: 'single' as const,
        marks: 2,
        correctOptionId: 'A',
      },
      {
        id: 'attempted-wrong',
        sectionId: 'paper-1',
        responseType: 'single' as const,
        marks: 2,
        correctOptionId: 'A',
      },
      {
        id: 'dropped-answered',
        sectionId: 'paper-1',
        responseType: 'single' as const,
        marks: 2,
        status: 'dropped' as const,
      },
      {
        id: 'dropped-unanswered',
        sectionId: 'paper-1',
        responseType: 'single' as const,
        marks: 2,
        status: 'dropped' as const,
      },
    ]
    const responses = {
      'attempted-correct': { questionId: 'attempted-correct', selectedOptionId: 'A' },
      'attempted-wrong': { questionId: 'attempted-wrong', selectedOptionId: 'B' },
      'dropped-answered': { questionId: 'dropped-answered', selectedOptionId: 'B' },
      // dropped-unanswered intentionally left without a response entry.
    }
    const result = scoreExam(
      profile,
      { profileCode: profile.code, profileVersion: profile.version, questions },
      responses,
      { paperValidation: { enforceQuestionCount: false, enforceMarks: false } },
    )

    const droppedAnswered = result.questions.find(
      (q) => q.questionId === 'dropped-answered',
    )
    const droppedUnanswered = result.questions.find(
      (q) => q.questionId === 'dropped-unanswered',
    )
    // Attempted dropped question: full marks (bulletin 3.5 item 6(c)).
    expect(droppedAnswered?.outcome).toBe('dropped-bonus')
    expect(droppedAnswered?.netMarks).toBe(2)
    // Unattempted dropped question: nothing — award-attempted, not award-all.
    expect(droppedUnanswered?.outcome).toBe('dropped')
    expect(droppedUnanswered?.netMarks).toBe(0)
  })

  test('the scoring engine honours award-all on GATE profiles', () => {
    const profile = GATE_DA_2027
    const questions = [
      {
        id: 'dropped-unanswered',
        sectionId: 'data-science-ai',
        responseType: 'numeric' as const,
        marks: 2,
        numericAnswer: { value: 10 },
        status: 'dropped' as const,
      },
    ]
    const result = scoreExam(
      profile,
      { profileCode: profile.code, profileVersion: profile.version, questions },
      {},
      { paperValidation: { enforceQuestionCount: false, enforceMarks: false } },
    )
    const dropped = result.questions[0]
    expect(dropped.outcome).toBe('dropped-bonus')
    expect(dropped.netMarks).toBe(2)
  })
})
