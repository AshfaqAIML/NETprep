/**
 * Portable CBT namespace tests (Prompt 18).
 *
 * Run: bun test tests/unit/cbt-portable-api.test.ts
 *
 * Pins the v1 portability contract:
 *   - identity assertions: mint/verify round-trip plus rejection of
 *     tampered signatures, wrong secrets, unknown issuers, expired tokens,
 *     foreign envelopes and future issue times;
 *   - issuer configuration parsing (short secrets filtered, bad JSON ignored);
 *   - the demo flag gate;
 *   - zod request contracts for every v1 write endpoint;
 *   - CORS allowlist parsing.
 */

import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { CbtAttemptError } from '../../src/lib/cbt/attempt'
import {
  ASSERTION_VERSION,
  demoAssertionsEnabled,
  identityIssuers,
  signIdentityAssertion,
  verifyIdentityAssertion,
} from '../../src/lib/cbt/v1/identity'
import {
  allowedV1Origins,
} from '../../src/lib/cbt/v1/http'
import {
  flagQuestionSchema,
  historyQuerySchema,
  responseSaveSchema,
  sessionCreateSchema,
  sessionSubmitSchema,
} from '../../src/lib/cbt/v1/service'

const SECRET = 'unit-test-secret-0123456789abcdef'
const SECRET_B = 'unit-test-secret-b-0123456789ab'

let originalSecrets: string | undefined
let originalDemo: string | undefined
let originalOrigins: string | undefined

beforeAll(() => {
  originalSecrets = process.env.CBT_IDENTITY_SECRETS
  originalDemo = process.env.CBT_DEMO_ASSERTIONS
  originalOrigins = process.env.CBT_V1_ALLOWED_ORIGINS
  process.env.CBT_IDENTITY_SECRETS = JSON.stringify({
    'unit-issuer': SECRET,
    'second-issuer': SECRET_B,
  })
})

afterAll(() => {
  if (originalSecrets !== undefined) process.env.CBT_IDENTITY_SECRETS = originalSecrets
  else delete process.env.CBT_IDENTITY_SECRETS
  if (originalDemo !== undefined) process.env.CBT_DEMO_ASSERTIONS = originalDemo
  else delete process.env.CBT_DEMO_ASSERTIONS
  if (originalOrigins !== undefined) process.env.CBT_V1_ALLOWED_ORIGINS = originalOrigins
  else delete process.env.CBT_V1_ALLOWED_ORIGINS
})

function nowSec(): number {
  return Math.floor(Date.now() / 1000)
}

function mint(overrides: Record<string, unknown> = {}, secret = SECRET): string {
  return signIdentityAssertion(
    {
      iss: 'unit-issuer',
      sub: 'user-42',
      name: 'Unit Candidate',
      iat: nowSec(),
      exp: nowSec() + 3600,
      ...overrides,
    } as never,
    secret,
  )
}

describe('identity assertions', () => {
  test('a valid assertion round-trips its claims', () => {
    const claims = verifyIdentityAssertion(mint())
    expect(claims.sub).toBe('user-42')
    expect(claims.iss).toBe('unit-issuer')
    expect(claims.v).toBe(ASSERTION_VERSION)
  })

  test('a tampered signature is rejected', () => {
    const raw = mint()
    const tampered = `${raw.slice(0, -6)}AAAAAA`
    expect(() => verifyIdentityAssertion(tampered)).toThrow(CbtAttemptError)
    try {
      verifyIdentityAssertion(tampered)
    } catch (error) {
      expect((error as CbtAttemptError).code).toBe('INVALID_IDENTITY_ASSERTION')
    }
  })

  test('a signature minted with a different secret is rejected', () => {
    expect(() => verifyIdentityAssertion(mint({}, SECRET_B))).toThrow(CbtAttemptError)
  })

  test('an unknown issuer is rejected with its own code', () => {
    try {
      verifyIdentityAssertion(mint({ iss: 'not-configured' }))
      expect.unreachable()
    } catch (error) {
      expect((error as CbtAttemptError).code).toBe('UNKNOWN_ASSERTION_ISSUER')
    }
  })

  test('expired assertions are rejected', () => {
    expect(() => verifyIdentityAssertion(mint({ exp: nowSec() - 5 }))).toThrow(CbtAttemptError)
  })

  test('assertions issued in the future are rejected', () => {
    expect(() => verifyIdentityAssertion(mint({ iat: nowSec() + 120 }))).toThrow(CbtAttemptError)
  })

  test('foreign envelope versions are rejected', () => {
    expect(() =>
      verifyIdentityAssertion(
        signIdentityAssertion(
          { iss: 'unit-issuer', sub: 'user', name: 'X', iat: nowSec(), exp: nowSec() + 60, v: 'vendor-v9' } as never,
          SECRET,
        ),
      ),
    ).toThrow(CbtAttemptError)
  })

  test('malformed tokens never resolve to an identity', () => {
    expect(() => verifyIdentityAssertion('garbage')).toThrow(CbtAttemptError)
    expect(() => verifyIdentityAssertion('a.b.c')).toThrow(CbtAttemptError)
    expect(() => verifyIdentityAssertion('.')).toThrow(CbtAttemptError)
  })

  test('issuer configuration filters malformed entries', () => {
    process.env.CBT_IDENTITY_SECRETS = JSON.stringify({
      good: SECRET,
      short: 'tiny',
    })
    const issuers = identityIssuers()
    expect(issuers.good).toBe(SECRET)
    expect(issuers.short).toBeUndefined()
    process.env.CBT_IDENTITY_SECRETS = 'not json at all'
    expect(Object.keys(identityIssuers())).toHaveLength(0)
    process.env.CBT_IDENTITY_SECRETS = JSON.stringify({ 'unit-issuer': SECRET, 'second-issuer': SECRET_B })
  })

  test('the demo flag is env-gated', () => {
    for (const value of ['1', 'true', 'YES']) {
      process.env.CBT_DEMO_ASSERTIONS = value
      expect(demoAssertionsEnabled()).toBe(true)
    }
    for (const value of ['', '0', 'false', 'off']) {
      process.env.CBT_DEMO_ASSERTIONS = value
      expect(demoAssertionsEnabled()).toBe(false)
    }
    delete process.env.CBT_DEMO_ASSERTIONS
    expect(demoAssertionsEnabled()).toBe(false)
    process.env.CBT_DEMO_ASSERTIONS = originalDemo ?? ''
  })
})

describe('v1 request contracts', () => {
  test('session creation requires exactly an exam code', () => {
    expect(sessionCreateSchema.safeParse({ examCode: 'GATE-CS-2027' }).success).toBe(true)
    expect(sessionCreateSchema.safeParse({}).success).toBe(false)
    expect(sessionCreateSchema.safeParse({ examCode: '' }).success).toBe(false)
    expect(
      sessionCreateSchema.safeParse({ examCode: 'X', userId: 'attacker' }).data,
    ).not.toHaveProperty('userId')
  })

  test('response patches require an answer, visit or telemetry field', () => {
    expect(responseSaveSchema.safeParse({ questionId: 'q1' }).success).toBe(false)
    expect(
      responseSaveSchema.safeParse({ questionId: 'q1', selectedOptionId: 'opt-1' }).success,
    ).toBe(true)
    expect(
      responseSaveSchema.safeParse({ questionId: 'q1', selectedOptionIds: ['a', 'b'] }).success,
    ).toBe(true)
    expect(
      responseSaveSchema.safeParse({ questionId: 'q1', numericValue: '12.5' }).success,
    ).toBe(true)
    expect(
      responseSaveSchema.safeParse({ questionId: 'q1', visited: true }).success,
    ).toBe(true)
    expect(
      responseSaveSchema.safeParse({ questionId: 'q1', timeSpentSec: 99_999 }).success,
    ).toBe(false)
  })

  test('flagging requires the question and the target state', () => {
    expect(flagQuestionSchema.safeParse({ questionId: 'q1', markedForReview: true }).success).toBe(true)
    expect(flagQuestionSchema.safeParse({ questionId: 'q1' }).success).toBe(false)
  })

  test('submission accepts only known reasons', () => {
    expect(sessionSubmitSchema.safeParse({}).success).toBe(true)
    expect(sessionSubmitSchema.safeParse({ reason: 'manual' }).success).toBe(true)
    expect(sessionSubmitSchema.safeParse({ reason: 'timer_expired' }).success).toBe(true)
    expect(sessionSubmitSchema.safeParse({ reason: 'because' }).success).toBe(false)
  })

  test('history paging coerces and caps', () => {
    const parsed = historyQuerySchema.parse({ limit: '15', offset: '30' })
    expect(parsed.limit).toBe(15)
    expect(parsed.offset).toBe(30)
    expect(historyQuerySchema.parse({}).limit).toBe(20)
    expect(historyQuerySchema.safeParse({ limit: 999 }).success).toBe(false)
    expect(historyQuerySchema.safeParse({ offset: -1 }).success).toBe(false)
  })

  test('the CORS allowlist parses comma-separated origins', () => {
    process.env.CBT_V1_ALLOWED_ORIGINS = 'http://a.test, https://b.test ,,'
    expect(allowedV1Origins()).toEqual(['http://a.test', 'https://b.test'])
    process.env.CBT_V1_ALLOWED_ORIGINS = originalOrigins ?? ''
  })
})
