/**
 * Attempt response-integrity chain tests (Prompt 4 / security doc §5.7).
 *
 * Run: bun test tests/unit/cbt-integrity.test.ts
 */

import { describe, expect, test } from 'bun:test'
import {
  advanceResponsesChain,
  canonicalResponsesJson,
  computeResponsesHash,
  parseIntegrityState,
  verifyResponsesChain,
} from '../../src/lib/cbt/attempt-integrity.ts'

const ATTEMPT = 'attempt-123'
const responsesA = {
  q1: { questionId: 'q1', visited: true, selected: ['A'] },
  q2: { questionId: 'q2', visited: true, marked: true },
}
const responsesB = {
  ...responsesA,
  q2: { questionId: 'q2', visited: true, marked: true, selected: ['B'] },
}

describe('canonical response JSON', () => {
  test('is key-order independent', () => {
    expect(canonicalResponsesJson(responsesA)).toBe(
      canonicalResponsesJson({
        q2: responsesA.q2,
        q1: responsesA.q1,
      }),
    )
  })

  test('sorts nested object keys', () => {
    const canonical = canonicalResponsesJson({
      q1: { selected: ['A'], questionId: 'q1', visited: true },
    })
    expect(canonical).toBe(
      '{"q1":{"questionId":"q1","selected":["A"],"visited":true}}',
    )
  })
})

describe('responses hash chain', () => {
  test('genesis hash is deterministic', () => {
    const a = computeResponsesHash(responsesA, null, ATTEMPT)
    expect(a).toBe(computeResponsesHash(responsesA, null, ATTEMPT))
    expect(a).toHaveLength(64)
  })

  test('chaining on the previous hash changes the head', () => {
    const head1 = computeResponsesHash(responsesA, null, ATTEMPT)
    const head2 = computeResponsesHash(responsesB, head1, ATTEMPT)
    const unchained = computeResponsesHash(responsesB, null, ATTEMPT)
    expect(head2).not.toBe(head1)
    expect(head2).not.toBe(unchained)
  })

  test('is scoped per attempt', () => {
    expect(computeResponsesHash(responsesA, null, 'attempt-1')).not.toBe(
      computeResponsesHash(responsesA, null, 'attempt-2'),
    )
  })
})

describe('chain verification', () => {
  test('accepts a consistent save chain', () => {
    // Save 1: from genesis (stored = new for the initial save).
    const save1 = advanceResponsesChain({
      attemptId: ATTEMPT,
      storedResponses: responsesA,
      responses: responsesA,
      storedHash: null,
      integrityRaw: null,
    })
    expect(save1.backfilled).toBe(true)

    // Verify the stored state.
    expect(
      verifyResponsesChain({
        attemptId: ATTEMPT,
        responses: responsesA,
        storedHash: save1.responsesHash,
        integrityRaw: save1.integrityJson,
      }),
    ).toEqual({ ok: true, legacy: false })

    // Save 2: verification basis = stored A, chain target = new B.
    const save2 = advanceResponsesChain({
      attemptId: ATTEMPT,
      storedResponses: responsesA,
      responses: responsesB,
      storedHash: save1.responsesHash,
      integrityRaw: save1.integrityJson,
    })
    expect(save2.backfilled).toBe(false)
    expect(
      verifyResponsesChain({
        attemptId: ATTEMPT,
        responses: responsesB,
        storedHash: save2.responsesHash,
        integrityRaw: save2.integrityJson,
      }).ok,
    ).toBe(true)
  })

  test('detects a tampered responsesJson', () => {
    const save1 = advanceResponsesChain({
      attemptId: ATTEMPT,
      storedResponses: responsesA,
      responses: responsesA,
      storedHash: null,
      integrityRaw: null,
    })
    // Direct DB edit: responses changed, hash not recomputed.
    expect(
      verifyResponsesChain({
        attemptId: ATTEMPT,
        responses: responsesB, // tampered
        storedHash: save1.responsesHash,
        integrityRaw: save1.integrityJson,
      }).ok,
    ).toBe(false)
  })

  test('detects a tampered hash', () => {
    const save1 = advanceResponsesChain({
      attemptId: ATTEMPT,
      storedResponses: responsesA,
      responses: responsesA,
      storedHash: null,
      integrityRaw: null,
    })
    expect(
      verifyResponsesChain({
        attemptId: ATTEMPT,
        responses: responsesA,
        storedHash: 'f'.repeat(64), // forged
        integrityRaw: save1.integrityJson,
      }).ok,
    ).toBe(false)
  })

  test('legacy rows without a hash pass (upgrade path)', () => {
    expect(
      verifyResponsesChain({
        attemptId: ATTEMPT,
        responses: responsesA,
        storedHash: null,
        integrityRaw: null,
      }),
    ).toEqual({ ok: true, legacy: true })
  })

  test('advance refuses to launder tampered state', () => {
    const save1 = advanceResponsesChain({
      attemptId: ATTEMPT,
      storedResponses: responsesA,
      responses: responsesA,
      storedHash: null,
      integrityRaw: null,
    })
    // Stored pair is inconsistent: the stored responses were edited directly
    // in the database but the hash was not recomputed. Advance must refuse.
    expect(() =>
      advanceResponsesChain({
        attemptId: ATTEMPT,
        storedResponses: responsesB, // tampered stored state
        responses: responsesA,
        storedHash: save1.responsesHash,
        integrityRaw: save1.integrityJson,
      }),
    ).toThrow('EXAM_INTEGRITY')
  })

  test('integrity state parses defensively', () => {
    expect(parseIntegrityState(null)).toBeNull()
    expect(parseIntegrityState('not json')).toBeNull()
    expect(parseIntegrityState('{"savedCount": 3}')).toBeNull()
    const state = parseIntegrityState(
      JSON.stringify({ prevResponsesHash: 'abc', savedCount: 2, heartbeatGaps: 1 }),
    )
    expect(state).toEqual({
      prevResponsesHash: 'abc',
      savedCount: 2,
      heartbeatGaps: 1,
      backfilledAt: undefined,
    })
  })
})
