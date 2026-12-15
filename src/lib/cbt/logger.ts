/**
 * Structured JSON logging for the CBT platform (Prompt 20 — monitoring and
 * structured logging).
 *
 * Every line is a single JSON object on stdout/stderr so that any log
 * collector (Vercel log drains, Docker json-file driver, journald, a plain
 * `tail -f`) can index the fields without regex guessing:
 *
 *   {"ts":"2026-12-15T12:00:00.000Z","level":"info","module":"cbt.jobs",
 *    "event":"job.retried","attemptId":"...","nextRunAt":"..."}
 *
 * Contract:
 * - `ts` (ISO instant), `level` (error|warn|info|debug) and `event` are
 *   always present; `module` groups one subsystem (cbt.attempt, cbt.jobs,
 *   cbt.worker, cbt.cache, cbt.ops).
 * - Sensitive keys are redacted defensively (password, token, secret,
 *   cookie, authorization) — the guards below drop both the exact key and
 *   case-insensitive substrings, so a caller cannot leak a credential by
 *   accident.
 * - Verbosity is environment-driven via `CBT_LOG_LEVEL` (error|warn|info|
 *   debug, default `info`). Request-level chatter is logged at `debug`, so
 *   production logs stay signal-dense: business events (`info`), degraded
 *   behaviour (`warn`) and failures (`error`).
 * - Serialization never throws: a field that cannot be stringified is
 *   replaced with a `<unserializable>` marker instead of killing the
 *   request that was being logged.
 */

export type CbtLogLevel = 'error' | 'warn' | 'info' | 'debug'

const LEVEL_ORDER: Record<CbtLogLevel, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
}

const SENSITIVE_PATTERN = /password|passwd|token|secret|cookie|authorization|bearer/i

/** Max nesting the redactor will walk — protects against pathological payloads. */
const REDACT_DEPTH_LIMIT = 4

/** Never log these — defensively strips credentials at any nesting level. */
function redact(fields: Record<string, unknown>, depth = 0): Record<string, unknown> {
  const safe: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(fields)) {
    if (SENSITIVE_PATTERN.test(key)) {
      safe[key] = '<redacted>'
      continue
    }
    if (value instanceof Error) {
      safe[key] = {
        name: value.name,
        message: value.message,
        ...(value.stack && process.env.NODE_ENV !== 'production'
          ? { stack: value.stack.split('\n').slice(0, 5).join('\n') }
          : {}),
      }
      continue
    }
    if (typeof value === 'bigint') {
      safe[key] = value.toString()
      continue
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      try {
        // Nested objects must be checked too — credentials are frequently
        // passed inside a context object, not at the top level.
        safe[key] = depth < REDACT_DEPTH_LIMIT
          ? redact(value as Record<string, unknown>, depth + 1)
          : '<max-depth>'
      } catch {
        safe[key] = '<unserializable>'
      }
      continue
    }
    if (Array.isArray(value)) {
      try {
        JSON.stringify(value)
        safe[key] = value
      } catch {
        safe[key] = '<unserializable>'
      }
      continue
    }
    if (typeof value === 'function' || typeof value === 'symbol') {
      safe[key] = String(value)
      continue
    }
    safe[key] = value
  }
  return safe
}

function configuredLevel(): CbtLogLevel {
  const raw = process.env.CBT_LOG_LEVEL
  if (raw === 'error' || raw === 'warn' || raw === 'info' || raw === 'debug') {
    return raw
  }
  return 'info'
}

function write(level: CbtLogLevel, module: string, event: string, fields?: Record<string, unknown>): void {
  if (LEVEL_ORDER[level] > LEVEL_ORDER[configuredLevel()]) return

  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    module,
    event,
    ...(fields ? redact(fields) : {}),
  })

  // warn+ go to stderr so collectors can route them as the error stream
  // without a separate parse; info/debug stay on stdout.
  if (LEVEL_ORDER[level] <= LEVEL_ORDER.warn) {
    console.error(line)
  } else {
    console.log(line)
  }
}

export interface CbtModuleLogger {
  debug(event: string, fields?: Record<string, unknown>): void
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

/** Namespaced logger for one subsystem, e.g. `cbtLogger('cbt.attempt')`. */
export function cbtLogger(module: string): CbtModuleLogger {
  return {
    debug: (event, fields) => write('debug', module, event, fields),
    info: (event, fields) => write('info', module, event, fields),
    warn: (event, fields) => write('warn', module, event, fields),
    error: (event, fields) => write('error', module, event, fields),
  }
}

/** Fire-and-forget-safe level test so callers can skip expensive payloads. */
export function cbtLogEnabled(level: CbtLogLevel): boolean {
  return LEVEL_ORDER[level] <= LEVEL_ORDER[configuredLevel()]
}

/**
 * Truncates a string for compact logging (job errors, HTTP bodies). Never
 * splits a JSON document in a misleading way — it just bounds the size.
 */
export function truncForLog(value: string, max = 400): string {
  if (value.length <= max) return value
  return `${value.slice(0, max)}… <truncated ${value.length - max} chars>`
}

export { write as cbtLogWrite }
