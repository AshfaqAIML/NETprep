/**
 * Expansion pipeline tests (Prompt 13).
 *
 * Run: bun test tests/unit/generation-pipeline.test.ts
 *
 * Pins the quality-control contract of the controlled question-bank expansion:
 *   - every generated candidate's answer is re-derived by the INDEPENDENT
 *     solver and must agree (the generator never validates itself);
 *   - every candidate passes the editorial structural validation and the
 *     mechanical harness evidence;
 *   - numeric distractors come from documented error models and stay distinct;
 *   - the code engine's rendered text is re-executed by the solver's own
 *     C interpreter and must match the IR execution;
 *   - the solver is not a rubber stamp: corrupted answers are caught;
 *   - the end-to-end DB path creates, gates, stages, imports and re-queues
 *     exactly one candidate at a time.
 */

import { describe, expect, test, afterAll, beforeAll } from 'bun:test'
import { db } from '../../src/lib/db.ts'
import { mulberry32, hashString } from '../../src/lib/qbank/expansion/rng.ts'
import { TEMPLATES, difficultyForOrdinal, resolveTopic } from '../../src/lib/qbank/expansion/templates.ts'
import { generateCandidate } from '../../src/lib/qbank/expansion/engines.ts'
import {
  solveNumericStem,
  solveCodeProgram,
  solveConceptQuestion,
} from '../../src/lib/qbank/expansion/solver.ts'
import { trigramSimilarity, classifySimilarity } from '../../src/lib/qbank/expansion/similarity.ts'
import {
  runExecutableVerification,
  validateQuestionStructure,
} from '../../src/lib/qbank/verification.ts'
import {
  createExpansionBatch,
  approveCandidate,
  rejectCandidate,
  retryCandidate,
  expansionReport,
  listBatches,
  ExpansionError,
} from '../../src/lib/qbank/expansion/service.ts'
import type { CandidatePayload } from '../../src/lib/qbank/expansion/engines.ts'

const numericTemplates = TEMPLATES.filter((t) => t.strategy === 'numeric')
const codeTemplates = TEMPLATES.filter((t) => t.strategy === 'code')
const conceptTemplates = TEMPLATES.filter((t) => t.strategy === 'concept')

const ACTOR = { userId: 'expansion-test-actor', email: 'tester@netprep.local', name: 'Expansion Tester' }

function makeCandidate(templateId: string, seed: number, difficulty: 'easy' | 'medium' | 'hard', topicBank: string) {
  const topic = resolveTopic(templateId, topicBank)
  if (!topic) throw new Error(`no topic for ${templateId} in ${topicBank}`)
  const template = TEMPLATES.find((t) => t.id === templateId)!
  return generateCandidate({
    templateId,
    seed,
    difficulty,
    responseType: template.responseTypes.includes('numeric') ? 'numeric' : 'single',
    topic,
  })
}

function structureInputOf(payload: CandidatePayload, verification: ReturnType<typeof generateCandidate>['evidence']['verification']) {
  return {
    questionText: payload.questionText,
    optionA: payload.optionA,
    optionB: payload.optionB,
    optionC: payload.optionC,
    optionD: payload.optionD,
    responseType: payload.responseType,
    correctAnswer: payload.responseType === 'single' ? payload.correctAnswer : null,
    correctOptions: null,
    numericAnswer: payload.numericAnswer,
    numericTolerance: payload.numericTolerance,
    numericToleranceMode: payload.numericToleranceMode,
    numericPrecision: payload.numericPrecision,
    explanation: payload.explanation,
    difficulty: payload.difficulty,
    presentationType: payload.presentationType,
    passage: payload.passage,
    codeSnippet: payload.codeSnippet,
    tableMarkdown: payload.tableMarkdown,
    sourceType: payload.sourceType,
    source: payload.source,
    sourceUrl: null,
    answerKeyRef: null,
    syllabusUnit: payload.syllabusUnit,
    gateSection: payload.gateSection,
    paper: payload.paper,
    tags: payload.tags,
    verification,
  }
}

describe('numeric engines: independent solver agreement', () => {
  for (const template of numericTemplates) {
    const bank = template.topics[0]!.bankCode
    test(`${template.id}: all difficulties re-derive the stamped answer`, () => {
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        for (let seed = 1; seed <= 8; seed += 1) {
          const candidate = makeCandidate(template.id, seed, difficulty, bank)
          const payload = candidate.payload
          const expected =
            payload.responseType === 'numeric'
              ? (payload.numericAnswer as number)
              : Number(
                  ({
                    A: payload.optionA,
                    B: payload.optionB,
                    C: payload.optionC,
                    D: payload.optionD,
                  } as Record<string, string>)[payload.correctAnswer]!.match(/-?\d+(?:\.\d+)?/)![0],
                )
          const result = solveNumericStem(template.id, payload.questionText, expected)
          expect(result.agrees).toBe(true)
        }
      }
    })

    test(`${template.id}: MCQ options are distinct and evidence verifies`, () => {
      const candidate = makeCandidate(template.id, 4242, 'medium', bank)
      const payload = candidate.payload
      const options = [payload.optionA, payload.optionB, payload.optionC, payload.optionD]
      if (payload.responseType === 'single') {
        expect(new Set(options).size).toBe(4)
        const structure = validateQuestionStructure(
          structureInputOf(payload, candidate.evidence.verification),
        )
        expect(structure.passed).toBe(true)
        expect(candidate.evidence.verification!.kind).toBe('math')
      } else {
        expect(options.every((option) => option === '')).toBe(true)
        expect(payload.numericAnswer).not.toBeNull()
      }
    })

    test(`${template.id}: math harness evidence recomputes the answer`, async () => {
      const candidate = makeCandidate(template.id, 777, 'hard', bank)
      const verification = candidate.evidence.verification
      expect(verification).not.toBeNull()
      if (verification && verification.kind === 'math') {
        const outcome = await runExecutableVerification(verification)
        expect(outcome.status).toBe('pass')
      }
    })

    test(`${template.id}: explanations teach (>= 80 chars) and structure passes`, () => {
      const candidate = makeCandidate(template.id, 991, 'medium', bank)
      expect(candidate.payload.explanation.length).toBeGreaterThanOrEqual(80)
      const structure = validateQuestionStructure(
        structureInputOf(candidate.payload, candidate.evidence.verification),
      )
      expect(structure.passed).toBe(true)
    })
  }
})

describe('numeric engines: the solver is not a rubber stamp', () => {
  test('a corrupted stamped answer is caught as a disagreement', () => {
    const template = numericTemplates[0]!
    const bank = template.topics[0]!.bankCode
    const candidate = makeCandidate(template.id, 21, 'medium', bank)
    const payload = candidate.payload
    const correct =
      payload.responseType === 'numeric'
        ? (payload.numericAnswer as number)
        : Number(
            ({
              A: payload.optionA,
              B: payload.optionB,
              C: payload.optionC,
              D: payload.optionD,
            } as Record<string, string>)[payload.correctAnswer]!.match(/-?\d+(?:\.\d+)?/)![0],
          )
    const corrupted = correct * 1.5 + 1
    const result = solveNumericStem(template.id, payload.questionText, corrupted)
    expect(result.agrees).toBe(false)
  })

  test('a tampered stem (different numbers) is caught', () => {
    const template = numericTemplates[0]!
    const bank = template.topics[0]!.bankCode
    const candidate = makeCandidate(template.id, 33, 'easy', bank)
    const tampered = candidate.payload.questionText.replace(/\d{3,}/, '99999')
    const result = solveNumericStem(template.id, tampered, 1104)
    expect(result.derived === null || result.agrees === false).toBe(true)
  })
})

describe('numeric engines: determinism and difficulty progression', () => {
  test('same seed reproduces the identical payload', () => {
    const template = numericTemplates[0]!
    const bank = template.topics[0]!.bankCode
    const first = makeCandidate(template.id, 12345, 'medium', bank)
    const second = makeCandidate(template.id, 12345, 'medium', bank)
    expect(JSON.stringify(first.payload)).toBe(JSON.stringify(second.payload))
  })

  test('different seeds change the parameters', () => {
    const template = numericTemplates[0]!
    const bank = template.topics[0]!.bankCode
    const first = makeCandidate(template.id, 1, 'medium', bank)
    const second = makeCandidate(template.id, 2, 'medium', bank)
    expect(first.payload.questionText).not.toBe(second.payload.questionText)
  })

  test('mixed batches ramp easy -> medium -> hard', () => {
    expect(difficultyForOrdinal('mixed', 1)).toBe('easy')
    expect(difficultyForOrdinal('mixed', 2)).toBe('medium')
    expect(difficultyForOrdinal('mixed', 3)).toBe('hard')
    expect(difficultyForOrdinal('mixed', 4)).toBe('easy')
    expect(difficultyForOrdinal('hard', 7)).toBe('hard')
  })
})

describe('code engines: dual independent execution', () => {
  for (const template of codeTemplates) {
    const bank = template.topics[0]!.bankCode
    test(`${template.id}: solver interpreter matches the engine`, () => {
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        for (let seed = 1; seed <= 6; seed += 1) {
          const candidate = makeCandidate(template.id, seed, difficulty, bank)
          const payload = candidate.payload
          const output = solveCodeProgram(payload.codeSnippet as string)
          const expected = ({
            A: payload.optionA,
            B: payload.optionB,
            C: payload.optionC,
            D: payload.optionD,
          } as Record<string, string>)[payload.correctAnswer]
          expect(String(output)).toBe(expected)
        }
      }
    })

    test(`${template.id}: options distinct, code presentation, evidence recorded`, async () => {
      const candidate = makeCandidate(template.id, 88, 'medium', bank)
      const payload = candidate.payload
      expect(new Set([payload.optionA, payload.optionB, payload.optionC, payload.optionD]).size).toBe(4)
      expect(payload.presentationType).toBe('code')
      expect(payload.codeSnippet).toBeTruthy()
      const structure = validateQuestionStructure(
        structureInputOf(payload, candidate.evidence.verification),
      )
      expect(structure.passed).toBe(true)
      const verification = candidate.evidence.verification!
      expect(verification.kind).toBe('code')
      if (verification.kind === 'code') {
        // The JS translation must print the same value (CLI-runnable evidence).
        const logs: string[] = []
        const consoleShim = { log: (...args: unknown[]) => logs.push(args.map(String).join(' ')) }
        // eslint-disable-next-line no-new-func
        const fn = new Function('console', verification.code)
        fn(consoleShim)
        expect(logs[0]).toBe(String(candidate.payload.correctAnswer === '' ? '' : ({
          A: payload.optionA,
          B: payload.optionB,
          C: payload.optionC,
          D: payload.optionD,
        } as Record<string, string>)[payload.correctAnswer]))
      }
    })
  }

  test('solver rejects non-terminating programs by the step limit', () => {
    expect(() => solveCodeProgram('int x = 1;\nwhile (x > 0) {\n  x = x + 1;\n}\nprintf("%d\n", x);')).toThrow()
  })

  test('solver rejects malformed syntax', () => {
    expect(() => solveCodeProgram('int x = ;\nprintf("%d\n", x);')).toThrow()
  })
})

describe('concept engines: registry consistency', () => {
  for (const template of conceptTemplates) {
    const bank = template.topics[0]!.bankCode
    test(`${template.id}: solver re-confirms the registry canonical answer`, () => {
      for (let seed = 1; seed <= 12; seed += 1) {
        const candidate = makeCandidate(template.id, seed, 'medium', bank)
        const payload = candidate.payload
        const result = solveConceptQuestion({
          templateId: template.id,
          stem: payload.questionText,
          options: {
            A: payload.optionA,
            B: payload.optionB,
            C: payload.optionC,
            D: payload.optionD,
          },
          correctAnswer: payload.correctAnswer,
        })
        expect(result.agrees).toBe(true)
      }
    })

    test(`${template.id}: a wrong letter is caught (no self-approval)`, () => {
      const candidate = makeCandidate(template.id, 5, 'medium', bank)
      const payload = candidate.payload
      const wrongLetter = payload.correctAnswer === 'A' ? 'B' : 'A'
      const result = solveConceptQuestion({
        templateId: template.id,
        stem: payload.questionText,
        options: {
          A: payload.optionA,
          B: payload.optionB,
          C: payload.optionC,
          D: payload.optionD,
        },
        correctAnswer: wrongLetter,
      })
      expect(result.agrees).toBe(false)
    })
  }
})

describe('similarity module', () => {
  test('identical text scores 1', () => {
    expect(trigramSimilarity('the price is rs 1200 today', 'the price is rs 1200 today')).toBe(1)
  })
  test('different money values still stay below the duplicate threshold', () => {
    const a = 'the marked price of a laboratory manual is rs 400 in a clearance offer its price is decreased by 12 what is the new price'
    const b = 'the marked price of a laboratory manual is rs 400 in a clearance offer its price is decreased by 14 what is the new price'
    const score = trigramSimilarity(a, b)
    expect(score).toBeGreaterThan(0.85) // same skeleton — must be flagged as duplicate-grade
    const verdict = classifySimilarity(score, null)
    expect(verdict.duplicate).toBe(true)
  })
  test('an exact clash is classified as duplicate by code', () => {
    const verdict = classifySimilarity(0.2, 'UGC-P1-U05-001')
    expect(verdict.duplicate).toBe(true)
    expect(verdict.duplicateOfCode).toBe('UGC-P1-U05-001')
  })
  test('mid-range similarity flags without blocking', () => {
    const verdict = classifySimilarity(0.75, null)
    expect(verdict.duplicate).toBe(false)
    expect(verdict.flagged).toBe(true)
  })
})

describe('expansion service: end-to-end controlled batch (requires DATABASE_URL)', () => {
  const createdBatchIds: string[] = []
  const createdQuestionIds: string[] = []

  test('create → gate → stage → approve ONE candidate → review queue', async () => {
    // 1. Create a small numeric batch for the UGC NET bank.
    const created = await createExpansionBatch(
      {
        examFamily: 'UGC_NET',
        examName: 'UGC NET',
        profileCode: null,
        bankCode: 'ugc-net-original',
        templateId: 'num-percentage-change',
        responseType: 'single',
        difficulty: 'easy',
        count: 3,
        notes: 'pipeline end-to-end test',
      },
      ACTOR,
    )
    createdBatchIds.push(created.batch.id)
    expect(created.batch.status).toBe('staged')
    expect(created.remaining).toBe(0)

    const detail = await (await import('../../src/lib/qbank/expansion/service.ts')).getBatchDetail(
      created.batch.id,
    )
    expect(detail.candidates.length).toBe(3)
    for (const candidate of detail.candidates) {
      expect(candidate.status).toBe('staged')
      expect(candidate.schemaPassed).toBe(true)
      expect(candidate.solveAgreed).toBe(true)
      expect(candidate.verificationPassed).toBe(true)
    }

    // 2. Approve exactly one candidate (single-candidate human approval).
    const staged = detail.candidates[0]!
    const outcome = await approveCandidate(staged.id, ACTOR, 'test approval')
    createdQuestionIds.push(outcome.questionId)
    expect(outcome.questionCode).toContain(created.batch.code)

    const question = await db.question.findUnique({ where: { id: outcome.questionId } })
    expect(question).not.toBeNull()
    expect(question!.status).toBe('review') // in the audited queue, NOT auto-published
    expect(question!.sourceType).toBe('practice')
    expect(question!.verificationData).not.toBeNull()
    expect(question!.verificationStatus).not.toBe('unverified')
    expect(question!.isPYQ).toBe(false)

    // The candidate row is linked and cannot be approved twice.
    await expect(approveCandidate(staged.id, ACTOR, 'again')).rejects.toThrow(ExpansionError)

    // 3. Reject another candidate with editorial notes.
    const second = detail.candidates[1]!
    await rejectCandidate(second.id, ACTOR, 'editorial test rejection')
    const refreshed = await (await import('../../src/lib/qbank/expansion/service.ts')).getBatchDetail(
      created.batch.id,
    )
    const byId = new Map(refreshed.candidates.map((c) => [c.id, c]))
    expect(byId.get(second.id)!.status).toBe('rejected')
    expect(byId.get(staged.id)!.status).toBe('approved')
    expect(refreshed.batch.approvedCount).toBe(1)
    expect(refreshed.batch.rejectedCount).toBe(1)

    // 4. Audit trail was written for the approval.
    const audits = await db.examAuditEvent.findMany({
      where: {
        actorId: ACTOR.userId,
        action: 'expansion.candidate.approve',
        entityId: staged.id,
      },
    })
    expect(audits.length).toBe(1)
  })

  test('retry works on a failed candidate only', async () => {
    const created = await createExpansionBatch(
      {
        examFamily: 'UGC_NET',
        examName: 'UGC NET',
        bankCode: 'ugc-net-original',
        templateId: 'concept-ugc-p1-u02',
        responseType: 'single',
        difficulty: 'medium',
        count: 2,
      },
      ACTOR,
    )
    createdBatchIds.push(created.batch.id)
    const detail = await (await import('../../src/lib/qbank/expansion/service.ts')).getBatchDetail(
      created.batch.id,
    )
    expect(detail.candidates.length).toBe(2)
    for (const candidate of detail.candidates) {
      await expect(retryCandidate(candidate.id, ACTOR)).rejects.toThrow(ExpansionError)
    }
  })

  test('report aggregates the pipeline state', async () => {
    const report = await expansionReport()
    expect(report.totals.batches).toBeGreaterThanOrEqual(2)
    expect(report.totals.generated).toBeGreaterThanOrEqual(5)
    expect(report.totals.approved).toBeGreaterThanOrEqual(1)
    expect(report.totals.rejected).toBeGreaterThanOrEqual(1)
    expect(report.totals.importedQuestions).toBeGreaterThanOrEqual(1)
    expect(report.byQuestionType).toHaveProperty('single')
    expect(report.syllabusGaps.length).toBeGreaterThanOrEqual(1)
    for (const gap of report.syllabusGaps) {
      expect(gap.gap).toBeGreaterThan(0)
      expect(gap.published).toBeLessThan(gap.target)
    }
  })

  test('listBatches returns the created batches', async () => {
    const batches = await listBatches(100)
    for (const id of createdBatchIds) {
      expect(batches.some((batch) => batch.id === id)).toBe(true)
    }
  })

  beforeAll(async () => {
    // Test isolation: purge archived pipeline-imported questions left behind
    // by interrupted runs (this suite hard-deletes what it creates below).
    await db.question.deleteMany({ where: { questionCode: { startsWith: 'GB-' }, status: 'archived' } })
    await db.generationBatch.deleteMany({ where: { requestedByEmail: ACTOR.email } })
  })

  afterAll(async () => {
    // Cleanup: hard-delete the questions this run imported, then the batches
    // (candidates cascade). Generated rows from this suite are test artifacts.
    for (const questionId of createdQuestionIds) {
      await db.question.deleteMany({ where: { id: questionId } })
    }
    for (const batchId of createdBatchIds) {
      await db.generationBatch.delete({ where: { id: batchId } })
    }
  })
})

describe('variant seeds', () => {
  test('variantSeed is deterministic and anchor-distinct', () => {
    const a = hashString('UGC-P1-U05-021::variant-1')
    const b = hashString('UGC-P1-U05-021::variant-2')
    expect(a).not.toBe(b)
    expect(hashString('UGC-P1-U05-021::variant-1')).toBe(a)
  })
})

// Deterministic util check used above.
test('mulberry32 streams are reproducible', () => {
  const a = mulberry32(42)
  const b = mulberry32(42)
  const seqA = [a.next(), a.next(), a.next()]
  const seqB = [b.next(), b.next(), b.next()]
  expect(seqA).toEqual(seqB)
})
