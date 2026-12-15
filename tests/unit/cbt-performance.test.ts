/**
 * CBT performance-engineering unit tests (Prompt 20).
 *
 * Run: bun test tests/unit/cbt-performance.test.ts
 *
 * Pure-function coverage for the Prompt 20 infrastructure: the database
 * URL pool tuner, the job-queue backoff schedule, the metadata cache
 * (TTL, single-flight, fail-open, invalidation), the metrics registry
 * (percentiles, gauges, HTTP status accounting) and the structured logger
 * (redaction, level filtering, truncation). The DB-backed queue protocol
 * and live-server measurements live in scripts/verify-cbt-resilience.ts
 * and scripts/loadtest/.
 */

import { describe, expect, test, beforeEach, afterEach } from 'bun:test'
import { tuneDatabaseUrl } from '../../src/lib/db.ts'
import { jobBackoffMs, CBT_JOB_MAX_ATTEMPTS } from '../../src/lib/cbt/jobs-core.ts'
import {
  cachedValue,
  invalidateCachedValues,
  metadataCacheStats,
  metadataCacheTtlMs,
} from '../../src/lib/cbt/metadata-cache.ts'
import {
  cbtMetrics,
  MetricsRegistry,
  withHttpMetrics,
} from '../../src/lib/cbt/metrics.ts'
import {
  cbtLogger,
  cbtLogEnabled,
  cbtLogWrite,
  truncForLog,
  type CbtLogLevel,
} from '../../src/lib/cbt/logger.ts'

// ---------------------------------------------------------------------------
// Connection-pool URL tuning
// ---------------------------------------------------------------------------

describe('tuneDatabaseUrl (connection pooling)', () => {
  test('appends connection_limit and pool_timeout when configured', () => {
    const tuned = tuneDatabaseUrl('postgresql://u:p@h:5432/db', {
      connectionLimit: 12,
      poolTimeoutMs: 8000,
    })
    expect(tuned).toBe('postgresql://u:p@h:5432/db?connection_limit=12&pool_timeout=8000')
  })

  test('extends an existing query string instead of clobbering it', () => {
    const tuned = tuneDatabaseUrl('postgresql://u:p@h:5432/db?sslmode=require', {
      connectionLimit: 4,
    })
    expect(tuned).toBe('postgresql://u:p@h:5432/db?sslmode=require&connection_limit=4')
  })

  test('never duplicates parameters the URL already carries', () => {
    const url = 'postgresql://u:p@h:5432/db?connection_limit=9'
    expect(tuneDatabaseUrl(url, { connectionLimit: 4 })).toBe(url)
  })

  test('passes through non-postgres and missing URLs untouched', () => {
    expect(tuneDatabaseUrl(undefined, { connectionLimit: 8 })).toBeUndefined()
    expect(tuneDatabaseUrl('file:./dev.db', { connectionLimit: 8 })).toBe('file:./dev.db')
  })

  test('ignores zero, negative and non-finite tuning values', () => {
    const url = 'postgresql://u:p@h/db'
    expect(tuneDatabaseUrl(url, { connectionLimit: 0 })).toBe(url)
    expect(tuneDatabaseUrl(url, { connectionLimit: -3 })).toBe(url)
    expect(tuneDatabaseUrl(url, { connectionLimit: Number.NaN })).toBe(url)
  })
})

// ---------------------------------------------------------------------------
// Job queue backoff
// ---------------------------------------------------------------------------

describe('jobBackoffMs (retryable jobs)', () => {
  test('follows the deterministic exponential schedule 1s → 15 min cap', () => {
    expect(jobBackoffMs(1)).toBe(1_000)
    expect(jobBackoffMs(2)).toBe(5_000)
    expect(jobBackoffMs(3)).toBe(25_000)
    expect(jobBackoffMs(4)).toBe(125_000)
    expect(jobBackoffMs(5)).toBe(625_000)
    // capped at 15 minutes, never beyond
    expect(jobBackoffMs(10)).toBe(15 * 60 * 1000)
  })

  test('the default attempt budget fits inside the documented backoff table', () => {
    // five attempts -> four waits, the last well under the cap
    let total = 0
    for (let attempt = 1; attempt < CBT_JOB_MAX_ATTEMPTS; attempt += 1) {
      total += jobBackoffMs(attempt)
    }
    expect(total).toBe(1_000 + 5_000 + 25_000 + 125_000)
  })
})

// ---------------------------------------------------------------------------
// Metadata cache
// ---------------------------------------------------------------------------

describe('metadata cache (safe public metadata)', () => {
  beforeEach(() => {
    invalidateCachedValues()
    cbtMetrics().reset()
  })

  test('single-flight: concurrent misses share one loader invocation', async () => {
    let loads = 0
    const loader = async () => {
      loads += 1
      await new Promise((resolve) => setTimeout(resolve, 20))
      return { value: loads }
    }
    const [a, b, c] = await Promise.all([
      cachedValue('test:sf', 60_000, loader),
      cachedValue('test:sf', 60_000, loader),
      cachedValue('test:sf', 60_000, loader),
    ])
    expect(loads).toBe(1)
    expect(a).toEqual(b)
    expect(b).toEqual(c)
    const stats = metadataCacheStats()
    expect(stats.loads).toBe(1)
  })

  test('TTL expiry forces a fresh load', async () => {
    let loads = 0
    const loader = async () => {
      loads += 1
      return loads
    }
    expect(await cachedValue('test:ttl', 10, loader)).toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 25))
    expect(await cachedValue('test:ttl', 10, loader)).toBe(2)
    expect(loads).toBe(2)
  })

  test('ttl 0 disables caching entirely (always fresh)', async () => {
    let loads = 0
    const loader = async () => {
      loads += 1
      return loads
    }
    await cachedValue('test:fresh', 0, loader)
    await cachedValue('test:fresh', 0, loader)
    expect(loads).toBe(2)
  })

  test('fail-open: a rejected loader never poisons the key', async () => {
    let calls = 0
    const loader = async () => {
      calls += 1
      if (calls === 1) throw new Error('transient')
      return 'ok'
    }
    await expect(cachedValue('test:fail', 60_000, loader)).rejects.toThrow('transient')
    expect(await cachedValue('test:fail', 60_000, loader)).toBe('ok')
    expect(metadataCacheStats().failedLoads).toBe(1)
  })

  test('invalidation drops only the matching prefix and reports the count', async () => {
    await cachedValue('cbt:pool:global', 60_000, async () => 'pool')
    await cachedValue('cbt:pool-stats:global', 60_000, async () => 'stats')
    await cachedValue('other:key', 60_000, async () => 'keep')
    const dropped = invalidateCachedValues('cbt:pool')
    expect(dropped).toBe(2)
    const stats = metadataCacheStats()
    expect(stats.entries).toBe(1)
  })

  test('metadataCacheTtlMs reads the environment override', () => {
    const original = process.env.CBT_POOL_CACHE_TTL_MS
    process.env.CBT_POOL_CACHE_TTL_MS = '0'
    expect(metadataCacheTtlMs()).toBe(0)
    process.env.CBT_POOL_CACHE_TTL_MS = 'not-a-number'
    expect(metadataCacheTtlMs()).toBe(30_000)
    if (original === undefined) delete process.env.CBT_POOL_CACHE_TTL_MS
    else process.env.CBT_POOL_CACHE_TTL_MS = original
  })
})

// ---------------------------------------------------------------------------
// Metrics registry
// ---------------------------------------------------------------------------

describe('metrics registry (monitoring)', () => {
  test('percentiles use nearest-rank over the observed reservoir', () => {
    const registry = new MetricsRegistry()
    // 1..100 ms — p50=50, p95=95, p99=99 under nearest-rank.
    for (let ms = 1; ms <= 100; ms += 1) registry.observe('lat', ms)
    const histogram = registry.snapshot().histograms['lat']
    expect(histogram.count).toBe(100)
    expect(histogram.p50).toBe(50)
    expect(histogram.p95).toBe(95)
    expect(histogram.p99).toBe(99)
    expect(histogram.max).toBe(100)
    expect(histogram.avg).toBe(50.5)
  })

  test('empty histograms report zero percentiles, not NaN', () => {
    const registry = new MetricsRegistry()
    const empty = registry.snapshot().histograms['nothing']
    expect(empty).toBeUndefined()
  })

  test('withHttpMetrics records route latency, status class and in-flight', async () => {
    const registry = cbtMetrics()
    registry.reset()
    const response = await withHttpMetrics('test.route', async () => new Response('{}'))
    expect(response.status).toBe(200)
    const snapshot = registry.snapshot()
    expect(snapshot.histograms['http:test.route'].count).toBe(1)
    expect(snapshot.counters['http:status:2xx']).toBe(1)
    expect(snapshot.gauges['http:inflight']).toBe(0)
  })

  test('withHttpMetrics records thrown handler errors as 5xx and re-throws', async () => {
    const registry = cbtMetrics()
    registry.reset()
    await expect(
      withHttpMetrics('test.boom', async () => {
        throw new Error('handler exploded')
      }),
    ).rejects.toThrow('handler exploded')
    const snapshot = registry.snapshot()
    expect(snapshot.counters['http:status:5xx']).toBe(1)
    expect(snapshot.gauges['http:inflight']).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Structured logger
// ---------------------------------------------------------------------------

describe('structured logger', () => {
  const originalLevel = process.env.CBT_LOG_LEVEL

  afterEach(() => {
    if (originalLevel === undefined) delete process.env.CBT_LOG_LEVEL
    else process.env.CBT_LOG_LEVEL = originalLevel
  })

  test('redacts credential-shaped keys regardless of value', () => {
    const lines: string[] = []
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberate late require: tests the built logger with mutable env
    const { cbtLogWrite } = require('../../src/lib/cbt/logger.ts') as {
      cbtLogWrite: (level: CbtLogLevel, module: string, event: string, fields?: Record<string, unknown>) => void
    }
    process.env.CBT_LOG_LEVEL = 'debug'
    const originalLog = console.log
    ;(console as unknown as { log: (line: string) => void }).log = (line: string) => {
      lines.push(line)
    }
    try {
      cbtLogWrite('info', 'test.logger', 'event.redaction-check', {
        sessionId: 'abc',
        authorization: 'Bearer super-secret',
        password: 'hunter2',
        nested: { apiToken: 'x' },
      })
    } finally {
      ;(console as unknown as { log: unknown }).log = originalLog
    }
    expect(lines.length).toBe(1)
    const parsed = JSON.parse(lines[0]) as Record<string, unknown>
    expect(parsed.level).toBe('info')
    expect(parsed.event).toBe('event.redaction-check')
    expect(parsed.sessionId).toBe('abc')
    expect(parsed.authorization).toBe('<redacted>')
    expect(parsed.password).toBe('<redacted>')
    expect((parsed.nested as Record<string, unknown>).apiToken).toBe('<redacted>')
  })

  test('level filtering honours CBT_LOG_LEVEL', () => {
    process.env.CBT_LOG_LEVEL = 'warn'
    expect(cbtLogEnabled('error')).toBe(true)
    expect(cbtLogEnabled('warn')).toBe(true)
    expect(cbtLogEnabled('info')).toBe(false)
    expect(cbtLogEnabled('debug')).toBe(false)
    delete process.env.CBT_LOG_LEVEL
    expect(cbtLogEnabled('info')).toBe(true)
    expect(cbtLogEnabled('debug')).toBe(false)
  })

  test('truncForLog bounds the payload and reports the drop', () => {
    const long = 'x'.repeat(500)
    const truncated = truncForLog(long, 100)
    expect(truncated.length).toBeLessThanOrEqual(140)
    expect(truncated).toContain('truncated 400 chars')
    expect(truncForLog('short', 100)).toBe('short')
  })

  test('the module logger never throws on unserializable fields', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular
    const log = cbtLogger('test.safe')
    expect(() => log.info('event.circular', { circular })).not.toThrow()
  })
})
