/**
 * Input validation and request-size limits (Prompt 19).
 *
 * Every JSON body that reaches a guarded route is parsed through
 * `readJsonBody`: the declared Content-Length is checked against the
 * preset's byte cap before reading (413 without touching the body), the
 * parsed JSON is validated with a zod schema (400 with a field-level
 * message), and bodies that arrive without Content-Length are measured
 * after reading. Presets can be retuned via `BODY_SIZE_OVERRIDES` using the
 * same `name=bytes;...` syntax as the rate limiter.
 */

import { z } from 'zod'
import { SecurityHttpError } from './errors'

export const BODY_SIZE_DEFAULTS: Record<string, number> = {
  'auth.register': 4_096,
  'cbt.start': 8_192,
  'cbt.save': 262_144, // 256KB — autosave batches stay well under this
  'cbt.submit': 262_144,
  'cbt.report': 16_384,
  'admin.default': 5_242_880, // bank imports are large, but bounded
  'v1.default': 131_072,
  default: 1_048_576,
}

export function bodySizeLimit(preset: string): number {
  const overrides = parseSizeOverrides(process.env.BODY_SIZE_OVERRIDES)
  const table = { ...BODY_SIZE_DEFAULTS, ...overrides }
  return table[preset] ?? table.default
}

function parseSizeOverrides(raw: string | undefined): Record<string, number> {
  const overrides: Record<string, number> = {}
  if (!raw) return overrides
  for (const entry of raw.split(';')) {
    const [name, value] = entry.split('=')
    const bytes = Number.parseInt(value ?? '', 10)
    if (name && Number.isFinite(bytes) && bytes > 0) {
      overrides[name.trim()] = bytes
    }
  }
  return overrides
}

export function parseContentLength(request: Request): number | null {
  const raw = request.headers.get('content-length')
  if (!raw) return null
  const value = Number.parseInt(raw, 10)
  return Number.isFinite(value) && value >= 0 ? value : null
}

/**
 * Read and validate a JSON request body under the given size preset.
 * Throws SecurityHttpError(400|413) which route guards map to responses.
 */
export async function readJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  preset: string = 'default',
): Promise<T> {
  const limit = bodySizeLimit(preset)

  const contentLength = parseContentLength(request)
  if (contentLength !== null && contentLength > limit) {
    throw SecurityHttpError.payloadTooLarge(limit)
  }

  const contentType = request.headers.get('content-type')
  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    throw SecurityHttpError.invalid('Content-Type must be application/json')
  }

  let raw: string
  try {
    raw = await request.text()
  } catch {
    throw SecurityHttpError.invalid('Request body could not be read')
  }

  if (raw.length > limit) {
    throw SecurityHttpError.payloadTooLarge(limit)
  }

  let parsed: unknown
  try {
    parsed = raw.length === 0 ? {} : JSON.parse(raw)
  } catch {
    throw SecurityHttpError.invalid('Request body is not valid JSON')
  }

  const result = schema.safeParse(parsed)
  if (!result.success) {
    const first = result.error.issues[0]
    const path = first ? first.path.join('.') || 'body' : 'body'
    throw SecurityHttpError.invalid(`${path}: ${first?.message ?? 'failed validation'}`)
  }
  return result.data
}
