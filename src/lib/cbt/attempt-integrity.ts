/**
 * Response-integrity chain for CBT attempts (Prompt 4 / security doc §5.7).
 *
 * Every persisted response state is chained with HMAC-SHA-256:
 *
 *   hash_n = HMAC-SHA-256(secret, hash_{n-1} + '\u0001' + canonicalResponses_n)
 *
 * - the current chain head is stored on `ExamAttempt.responsesHash`;
 * - the previous head (`prevResponsesHash`) lives inside `integrityJson`,
 *   so the stored pair is verifiable without keeping the full history;
 * - `verifyResponsesChain` recomputes the head from the stored previous head
 *   and the stored responses — a direct database edit of `responsesJson`
 *   (or a replayed stale write) no longer matches and submission refuses;
 * - rows written before this mechanism existed have `responsesHash = null`:
 *   verification is skipped and the first save backfills the chain
 *   (documented upgrade path, keeps existing attempts startable).
 */

import { createHmac, timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'
import { recordExamAudit } from './audit'

const GENESIS = 'genesis'

export interface IntegrityState {
  prevResponsesHash: string
  savedCount: number
  heartbeatGaps: number
  backfilledAt?: string
}

function integritySecret(): string {
  return (
    process.env.CBT_INTEGRITY_SECRET ??
    process.env.AUTH_SECRET ??
    'netprep-cbt-dev-integrity-secret'
  )
}

/** Deterministic JSON with recursively sorted object keys. */
export function canonicalResponsesJson(responses: unknown): string {
  const sortValue = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sortValue)
    if (value !== null && typeof value === 'object') {
      const sorted: Record<string, unknown> = {}
      for (const key of Object.keys(value as Record<string, unknown>).sort()) {
        sorted[key] = sortValue((value as Record<string, unknown>)[key])
      }
      return sorted
    }
    return value
  }
  return JSON.stringify(sortValue(responses))
}

export function computeResponsesHash(
  responses: unknown,
  previousHash: string | null,
  attemptId: string,
): string {
  return createHmac('sha256', integritySecret())
    .update(`${attemptId}\u0001${previousHash ?? GENESIS}\u0001${canonicalResponsesJson(responses)}`)
    .digest('hex')
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function parseIntegrityState(raw: string | null | undefined): IntegrityState | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<IntegrityState>
    if (typeof parsed.prevResponsesHash !== 'string') return null
    return {
      prevResponsesHash: parsed.prevResponsesHash,
      savedCount: typeof parsed.savedCount === 'number' ? parsed.savedCount : 0,
      heartbeatGaps: typeof parsed.heartbeatGaps === 'number' ? parsed.heartbeatGaps : 0,
      backfilledAt: parsed.backfilledAt,
    }
  } catch {
    return null
  }
}

export interface ChainVerification {
  ok: boolean
  /** True when the row predates the chain and was not backfilled yet. */
  legacy: boolean
}

/**
 * Recomputes the chain head for a stored attempt row. The recomputation uses
 * the *previous* head from `integrityJson`, so an attacker must know the
 * server secret to forge a consistent pair.
 */
export function verifyResponsesChain(input: {
  attemptId: string
  responses: unknown
  storedHash: string | null
  integrityRaw: string | null | undefined
}): ChainVerification {
  if (!input.storedHash) return { ok: true, legacy: true }
  const state = parseIntegrityState(input.integrityRaw)
  if (!state) return { ok: false, legacy: false }
  const recomputed = computeResponsesHash(
    input.responses,
    state.prevResponsesHash,
    input.attemptId,
  )
  return { ok: safeEqual(recomputed, input.storedHash), legacy: false }
}

export interface ChainAdvanceInput {
  attemptId: string
  /** The responses currently persisted on the row (verification basis). */
  storedResponses: unknown
  /** The responses that are about to be saved (chain head target). */
  responses: unknown
  storedHash: string | null
  integrityRaw: string | null | undefined
}

export interface ChainAdvanceResult {
  responsesHash: string
  integrityJson: string
  /** Upgraded a legacy row without a chain. */
  backfilled: boolean
}

/**
 * Advances the chain for the next save. Verifies the stored state first —
 * a tampered row throws so the write path never launders bad state.
 */
export function advanceResponsesChain(
  input: ChainAdvanceInput,
): ChainAdvanceResult {
  // Verification uses the STORED responses: the row as last written must
  // still match its stored head. New responses are then chained on top.
  const verification = verifyResponsesChain({
    attemptId: input.attemptId,
    responses: input.storedResponses,
    storedHash: input.storedHash,
    integrityRaw: input.integrityRaw,
  })
  if (!verification.ok) {
    throw new Error('EXAM_INTEGRITY: stored responses failed the integrity chain')
  }

  const state: IntegrityState =
    parseIntegrityState(input.integrityRaw) ??
    ({ prevResponsesHash: GENESIS, savedCount: 0, heartbeatGaps: 0 } satisfies IntegrityState)

  const backfilled = !input.storedHash
  const nextHash = computeResponsesHash(input.responses, input.storedHash, input.attemptId)
  const nextState: IntegrityState = {
    ...state,
    prevResponsesHash: input.storedHash ?? GENESIS,
    savedCount: state.savedCount + 1,
    ...(backfilled ? { backfilledAt: new Date().toISOString() } : {}),
  }

  return {
    responsesHash: nextHash,
    integrityJson: JSON.stringify(nextState),
    backfilled,
  }
}

/** Records a heartbeat gap for audit telemetry (never auto-punitive). */
export async function noteHeartbeatGap(attemptId: string): Promise<void> {
  const row = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { integrityJson: true },
  })
  if (!row) return
  const state =
    parseIntegrityState(row.integrityJson) ??
    ({ prevResponsesHash: GENESIS, savedCount: 0, heartbeatGaps: 0 } satisfies IntegrityState)
  await db.examAttempt.update({
    where: { id: attemptId },
    data: {
      integrityJson: JSON.stringify({ ...state, heartbeatGaps: state.heartbeatGaps + 1 }),
    },
  })
}

/** Audit hook used when submission refuses a tampered chain. */
export async function reportIntegrityFailure(
  attemptId: string,
  userId: string,
): Promise<void> {
  await recordExamAudit({
    actorId: userId,
    actorRole: 'candidate',
    action: 'attempt.integrity-failure',
    entityType: 'ExamAttempt',
    entityId: attemptId,
    payload: { detectedAt: new Date().toISOString() },
  })
  // Prompt 19: the response-hash-chain failure is also a platform security
  // event (severity critical) so it lands in the SecurityAuditLog trail.
  const { logSecurityEvent } = await import('@/lib/security/audit')
  void logSecurityEvent({
    category: 'integrity',
    action: 'attempt.integrity-failure',
    outcome: 'denied',
    severity: 'critical',
    actorId: userId,
    actorRole: 'candidate',
    targetKind: 'examAttempt',
    targetId: attemptId,
  })
}
