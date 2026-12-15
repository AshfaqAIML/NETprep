/**
 * TTL cache for safe public metadata (Prompt 20 — "caching for safe public
 * metadata" + efficient examination-paper allocation).
 *
 * What may live here — the whitelist is enforced by convention and reviewed
 * at call sites, and every current entry is derived only from *published*
 * rows with no candidate identity in it:
 *
 *   cbt:pool:<bankSignature>       full pool candidates used to allocate papers
 *   cbt:pool-stats:<bankSignature>  deliverable-question statistics (catalogue)
 *
 * What must never live here: anything keyed by user, anything containing
 * answer keys surfaced to a candidate (the sanitizer strips keys before the
 * payload is built — cached data is upstream of that), attempts, responses
 * or session state. The cache is per-process, in memory; on serverless each
 * lambda instance keeps its own copy (see the deployment report for the
 * consequences and the recommended external cache tier for a multi-instance
 * fleet).
 *
 * Two guarantees matter as much as the TTL:
 *
 * 1. Single-flight (stampede guard): when an entry expires under a burst of
 *    catalogue requests, exactly ONE pool query runs; every other caller
 *    awaits the same in-flight promise. A cache stampede at 5 000
 *    candidates would otherwise turn a cold cache into 5 000 full-bank
 *    queries at once.
 * 2. Fail-open semantics: if the loader throws, the in-flight entry is
 *    dropped and the error propagates — a broken cache never serves stale
 *    garbage, it just costs the next request a fresh load.
 *
 * Invalidation: `invalidateCachedValues('cbt:pool')` drops the pool keys;
 * it is called by the in-app publication surfaces (question/bank state
 * changes) so a publish is visible immediately on the instance that
 * performed it. Cross-instance freshness is bounded by the TTL — 30 s by
 * default, tuned by `CBT_POOL_CACHE_TTL_MS` (0 disables caching entirely).
 */

import { cbtMetrics } from './metrics'

interface CacheEntry {
  value: unknown
  expiresAt: number
}

interface CacheState {
  entries: Map<string, CacheEntry>
  inflight: Map<string, Promise<unknown>>
  hits: number
  misses: number
  loads: number
  evictionsFromErrors: number
}

const globalForCache = globalThis as unknown as {
  __cbtMetadataCache?: CacheState
}

function cacheState(): CacheState {
  if (!globalForCache.__cbtMetadataCache) {
    globalForCache.__cbtMetadataCache = {
      entries: new Map(),
      inflight: new Map(),
      hits: 0,
      misses: 0,
      loads: 0,
      evictionsFromErrors: 0,
    }
  }
  return globalForCache.__cbtMetadataCache
}

export function metadataCacheTtlMs(): number {
  const raw = Number(process.env.CBT_POOL_CACHE_TTL_MS)
  if (!Number.isFinite(raw) || raw < 0) return 30_000
  return raw
}

/**
 * Read-through cache lookup. `loader` must be idempotent and side-effect
 * free (a DB read), because it may be retried by the next caller when a
 * previous load failed.
 */
export async function cachedValue<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  if (ttlMs <= 0) return await loader()

  const state = cacheState()
  const now = Date.now()
  const entry = state.entries.get(key)
  if (entry && entry.expiresAt > now) {
    state.hits += 1
    return entry.value as T
  }

  // Freshen under single-flight: reuse a load somebody else already started.
  const existing = state.inflight.get(key)
  if (existing) {
    state.misses += 1
    return (await existing) as T
  }

  state.misses += 1
  state.loads += 1
  const load = loader().then((value) => {
    state.entries.set(key, { value, expiresAt: Date.now() + ttlMs })
    state.inflight.delete(key)
    return value
  })
  state.inflight.set(key, load)

  // Fail-open: a rejected loader must never poison the key.
  load.catch(() => {
    state.inflight.delete(key)
    state.entries.delete(key)
    state.evictionsFromErrors += 1
  })
  return (await load) as T
}

/**
 * Drop entries whose key starts with `prefix` (or all entries when `prefix`
 * is omitted). Returns how many entries were dropped, so callers can audit
 * the invalidation.
 */
export function invalidateCachedValues(prefix?: string): number {
  const state = cacheState()
  const victims: string[] = []
  for (const key of state.entries.keys()) {
    if (prefix === undefined || key.startsWith(prefix)) victims.push(key)
  }
  for (const key of victims) {
    state.entries.delete(key)
    state.inflight.delete(key)
  }
  return victims.length
}

export interface MetadataCacheStats {
  entries: number
  inflight: number
  hits: number
  misses: number
  loads: number
  failedLoads: number
  hitRate: number
  ttlMs: number
  poolCacheTtlMs: number
}

export function metadataCacheStats(): MetadataCacheStats {
  const state = cacheState()
  const lookups = state.hits + state.misses
  return {
    entries: state.entries.size,
    inflight: state.inflight.size,
    hits: state.hits,
    misses: state.misses,
    loads: state.loads,
    failedLoads: state.evictionsFromErrors,
    hitRate: lookups > 0 ? Math.round((state.hits / lookups) * 1000) / 10 : 0,
    ttlMs: metadataCacheTtlMs(),
    poolCacheTtlMs: metadataCacheTtlMs(),
  }
}

// ---------------------------------------------------------------------------
// Pool cache surface (the only keys the CBT platform currently caches)
// ---------------------------------------------------------------------------

/**
 * Stable signature for a profile's bank set: two profiles drawing from the
 * same active bank codes share one cached pool because the underlying
 * query is identical.
 */
export function poolCacheKey(bankSignature: string, variant: 'pool' | 'pool-stats'): string {
  return `cbt:${variant}:${bankSignature}`
}

/**
 * Invalidate cached question-pool data. Called on the in-app publication
 * surfaces so the instance that published stops serving pre-publish
 * statistics immediately.
 */
export function invalidateCbtPoolCache(): number {
  const dropped = invalidateCachedValues('cbt:pool')
  if (dropped > 0) cbtMetrics().incr('cbt:cache:pool-invalidations', dropped)
  return dropped
}
