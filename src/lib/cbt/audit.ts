/**
 * Append-only audit trail for every CBT configuration and content mutation.
 *
 * Mirrors doc 07 §5: ExamAuditEvent rows are written through this module only
 * — the application has no update or delete paths for audit events. Payloads
 * are sanitized so answer keys and secrets can never be persisted here.
 */

import { createHmac } from 'node:crypto'
import { db } from '@/lib/db'

export type AuditEntityType =
  | 'ExamProfileRecord'
  | 'QuestionBank'
  | 'Question'
  | 'ExamAttempt'
  | 'CandidateAccommodation'
  | 'GenerationBatch'
  | 'GenerationCandidate'
  | 'ExamDefinition'
  | 'ExamRegistration'
  // Prompt 21: platform-level administrative actions (data exports, queue
  // operations) audit against the system itself.
  | 'System'
  // Prompt 26: annual maintenance records (source monitoring, syllabus
  // changes, migrations, result revisions, archive, workflow cycles).
  | 'OfficialSourceWatch'
  | 'SyllabusChangeRecord'
  | 'QuestionMappingMigration'
  | 'ResultRevision'
  | 'ExaminationArchive'
  | 'MaintenanceCycle'

export interface ExamAuditInput {
  actorId: string
  actorRole?: string
  action: string
  entityType: AuditEntityType
  entityId: string
  /** Free-form context. Answer-key-like and secret-like keys are stripped. */
  payload?: Record<string, unknown>
  /** Raw client IP; stored only as a salted HMAC (doc 07 §5). */
  clientIp?: string
}

/** Keys that must never appear in an audit payload. */
const FORBIDDEN_PAYLOAD_KEYS = new Set([
  'correctAnswer',
  'correctOptions',
  'numericAnswer',
  'numericTolerance',
  'answerKey',
  'answerKeyRef',
  'explanation',
  'password',
  'passwordHash',
  'secret',
  'token',
  'paperJson',
  'responsesJson',
])

/** Maximum serialized payload size kept in an audit row (bytes). */
const MAX_PAYLOAD_BYTES = 16_384

function integritySecret(): string {
  return (
    process.env.CBT_INTEGRITY_SECRET ??
    process.env.AUTH_SECRET ??
    'netprep-cbt-dev-integrity-secret'
  )
}

export function hashClientIp(ip: string | undefined | null): string | null {
  if (!ip) return null
  return createHmac('sha256', integritySecret()).update(`ip:${ip}`).digest('hex')
}

/**
 * Deep-copies a payload while dropping forbidden keys. Unknown objects are
 * kept (JSON-serializable), but the guard keys are removed at every level.
 */
export function sanitizeAuditPayload(
  payload: Record<string, unknown> | undefined,
): Record<string, unknown> | null {
  if (!payload) return null
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(payload)) {
    if (FORBIDDEN_PAYLOAD_KEYS.has(key)) {
      clean[key] = '[redacted]'
      continue
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const nested = sanitizeAuditPayload(value as Record<string, unknown>)
      clean[key] = nested ?? {}
      continue
    }
    if (Array.isArray(value)) {
      clean[key] = value.slice(0, 100)
      continue
    }
    clean[key] = value
  }
  try {
    const serialized = JSON.stringify(clean)
    if (serialized.length > MAX_PAYLOAD_BYTES) {
      return { truncated: true, keys: Object.keys(clean) }
    }
    return JSON.parse(serialized)
  } catch {
    return { unserializable: true, keys: Object.keys(clean) }
  }
}

export async function recordExamAudit(input: ExamAuditInput): Promise<void> {
  const payload = sanitizeAuditPayload(input.payload)
  await db.examAuditEvent.create({
    data: {
      actorId: input.actorId,
      actorRole: input.actorRole ?? 'system',
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      payloadJson: payload ?? undefined,
      ipHash: hashClientIp(input.clientIp),
    },
  })
}
