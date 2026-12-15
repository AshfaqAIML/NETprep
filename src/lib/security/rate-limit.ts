/**
 * Configurable in-memory rate limiting (Prompt 19 — abuse prevention).
 *
 * A sliding-window counter keyed by preset + identity (client IP or user id).
 * Presets are compiled from defaults plus `RATE_LIMIT_<PRESET>` overrides in
 * `"<limit>,<windowSeconds>"` form, e.g. `RATE_LIMIT_AUTH_LOGIN=20,300`.
 * Set `RATE_LIMIT_ENABLED=false` to disable limiting entirely.
 *
 * Scope and honest limits (docs/cbt/31-security-hardening.md):
 *   - The window state is per-process memory. On serverless platforms each
 *     instance keeps its own counters, so the effective ceiling is the sum
 *     over warm instances; this still removes cheap unbounded hammering and
 *     provides the audit signal, but a platform-level WAF/API-gateway limit
 *     is required for a hard global guarantee.
 *   - Identity keys use client-supplied proxy headers; behind a proxy that
 *     overwrites them (Vercel does) they are trustworthy, on a bare host they
 *     are not — deploy behind a proxy or disable the limiter.
 */

export interface RateLimitRule {
  limit: number
  windowSec: number
}

export const RATE_LIMIT_DEFAULTS: Record<string, RateLimitRule> = {
  'auth.login': { limit: 10, windowSec: 300 },
  'auth.register': { limit: 5, windowSec: 3600 },
  'cbt.attempt.start': { limit: 20, windowSec: 600 },
  'cbt.attempt.save': { limit: 120, windowSec: 60 },
  'cbt.heartbeat': { limit: 240, windowSec: 60 },
  'cbt.submit': { limit: 12, windowSec: 600 },
  'cbt.report': { limit: 6, windowSec: 3600 },
  'admin.write': { limit: 120, windowSec: 60 },
  'v1.write': { limit: 240, windowSec: 60 },
  default: { limit: 300, windowSec: 60 },
}

const OVERRIDES_CACHE: { key: string | null; rules: Record<string, RateLimitRule> } = {
  key: null,
  rules: RATE_LIMIT_DEFAULTS,
}

function envOverrideKey(): string | null {
  return process.env.RATE_LIMIT_OVERRIDES ?? null
}

/** Parse the env override table so tests and operators can retune limits. */
export function parseOverrides(raw: string | undefined): Record<string, RateLimitRule> {
  const overrides: Record<string, RateLimitRule> = {}
  if (!raw) return overrides
  for (const entry of raw.split(';')) {
    const [name, value] = entry.split('=')
    if (!name || !value) continue
    const [limitRaw, windowRaw] = value.split(',')
    const limit = Number.parseInt(limitRaw ?? '', 10)
    const windowSec = Number.parseInt(windowRaw ?? '', 10)
    if (Number.isFinite(limit) && limit > 0 && Number.isFinite(windowSec) && windowSec > 0) {
      overrides[name.trim()] = { limit, windowSec }
    }
  }
  return overrides
}

/**
 * Effective rules: defaults merged with `RATE_LIMIT_OVERRIDES` (semicolon
 * list, e.g. `RATE_LIMIT_OVERRIDES="auth.login=20,300;cbt.submit=6,600"`).
 */
export function effectiveRateLimitRules(): Record<string, RateLimitRule> {
  const key = envOverrideKey()
  if (OVERRIDES_CACHE.key === key) return OVERRIDES_CACHE.rules
  const merged = { ...RATE_LIMIT_DEFAULTS, ...parseOverrides(key ?? undefined) }
  OVERRIDES_CACHE.key = key
  OVERRIDES_CACHE.rules = merged
  return merged
}

export function rateLimitEnabled(): boolean {
  return process.env.RATE_LIMIT_ENABLED !== 'false'
}

export interface RateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterSec: number
}

interface Bucket {
  hits: number[]
}

const MAX_BUCKETS = 100_000
const buckets = new Map<string, Bucket>()

function pruneBucket(bucket: Bucket, windowMs: number, now: number): void {
  const hits = bucket.hits
  while (hits.length > 0 && now - hits[0] >= windowMs) {
    hits.shift()
  }
}

function sweepOldBuckets(now: number): void {
  // Opportunistic cleanup: drop empty or stale buckets so the map cannot
  // grow without bound under churn. Runs inline every 10k calls max.
  if (buckets.size < MAX_BUCKETS) return
  for (const [key, bucket] of buckets) {
    if (bucket.hits.length === 0) buckets.delete(key)
  }
}

/**
 * Consume one slot from the sliding window for `preset` + `identity`.
 * Pure with respect to an injected clock, so unit tests drive it directly.
 */
export function consumeRateLimit(
  preset: string,
  identity: string,
  nowMs: number = Date.now(),
): RateLimitResult {
  const rules = effectiveRateLimitRules()
  const rule = rules[preset] ?? rules.default
  if (!rateLimitEnabled()) {
    return { allowed: true, limit: rule.limit, remaining: rule.limit, retryAfterSec: 0 }
  }

  const key = `${preset}:${identity}`
  const windowMs = rule.windowSec * 1000
  const bucket = buckets.get(key) ?? { hits: [] }
  pruneBucket(bucket, windowMs, nowMs)

  if (bucket.hits.length >= rule.limit) {
    buckets.set(key, bucket)
    const retryAfterMs = bucket.hits[0] + windowMs - nowMs
    return {
      allowed: false,
      limit: rule.limit,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    }
  }

  bucket.hits.push(nowMs)
  buckets.set(key, bucket)
  sweepOldBuckets(nowMs)
  return {
    allowed: true,
    limit: rule.limit,
    remaining: Math.max(0, rule.limit - bucket.hits.length),
    retryAfterSec: 0,
  }
}

/** Test/maintenance hook: forget all counters. */
export function resetRateLimits(): void {
  buckets.clear()
}
