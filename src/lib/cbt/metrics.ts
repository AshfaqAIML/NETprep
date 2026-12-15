/**
 * In-process metrics registry for the CBT platform (Prompt 20 — monitoring).
 *
 * Scope and honesty: this is a per-instance registry. It reports exactly
 * what one Node process observed — on Vercel that is one lambda, on the
 * standalone worker one process (see the deployment report). It is the
 * platform's built-in floor of observability that works with zero external
 * services; the production recommendation is to scrape
 * `/api/cbt/ops/metrics` into an external aggregator when one exists.
 *
 * Primitives:
 * - counters (`incr`) — cumulative events: requests, save conflicts, job
 *   retries, dead jobs;
 * - gauges (`setGauge`/`addGauge`) — instantaneous values: in-flight HTTP
 *   requests, pending queue jobs, cache entries;
 * - histograms (`observe`) — latency observations with a bounded reservoir
 *   (the most recent `RESERVOIR_MAX` samples are kept; `count` and `sum`
 *   never drop), reported as p50/p95/p99/max/avg.
 *
 * Storage hangs off `globalThis` so Next.js dev fast-refresh reuses one
 * registry instead of resetting counters per module reload, and so the API
 * route handlers and the job worker (which import the same compiled lib)
 * share the same instance in a single process.
 */

const RESERVOIR_MAX = 5000

export interface CbtHistogramSnapshot {
  count: number
  sum: number
  avg: number
  max: number
  p50: number
  p95: number
  p99: number
}

export interface CbtMetricsSnapshot {
  capturedAt: string
  /** Monotonic ms since the process (and this registry) started. */
  processUptimeMs: number
  counters: Record<string, number>
  gauges: Record<string, number>
  histograms: Record<string, CbtHistogramSnapshot>
}

interface HistogramState {
  samples: number[]
  count: number
  sum: number
  max: number
}

class MetricsRegistry {
  private readonly counters = new Map<string, number>()
  private readonly gauges = new Map<string, number>()
  private readonly histograms = new Map<string, HistogramState>()
  private startedAtMs = Date.now()

  incr(name: string, by = 1): void {
    this.counters.set(name, (this.counters.get(name) ?? 0) + by)
  }

  setGauge(name: string, value: number): void {
    this.gauges.set(name, value)
  }

  addGauge(name: string, delta: number): void {
    this.gauges.set(name, (this.gauges.get(name) ?? 0) + delta)
  }

  observe(name: string, valueMs: number): void {
    let state = this.histograms.get(name)
    if (!state) {
      state = { samples: [], count: 0, sum: 0, max: Number.NEGATIVE_INFINITY }
      this.histograms.set(name, state)
    }
    state.count += 1
    state.sum += valueMs
    state.max = Math.max(state.max, valueMs)
    if (state.samples.length >= RESERVOIR_MAX) {
      // Bounded reservoir: drop the oldest observation. Recent behaviour is
      // what the percentile needs under sustained load; count/sum keep the
      // full history for averages.
      state.samples.shift()
    }
    state.samples.push(valueMs)
  }

  private static percentile(sorted: number[], fraction: number): number {
    if (sorted.length === 0) return 0
    // Nearest-rank method: the smallest value whose cumulative share is at
    // least `fraction` — deterministic and collector-friendly.
    const rank = Math.max(1, Math.ceil(fraction * sorted.length))
    return sorted[Math.min(rank, sorted.length) - 1]
  }

  snapshot(): CbtMetricsSnapshot {
    const counters: Record<string, number> = {}
    for (const [name, value] of [...this.counters.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      counters[name] = value
    }
    const gauges: Record<string, number> = {}
    for (const [name, value] of [...this.gauges.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      gauges[name] = value
    }
    const histograms: Record<string, CbtHistogramSnapshot> = {}
    for (const [name, state] of [...this.histograms.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      const sorted = [...state.samples].sort((a, b) => a - b)
      histograms[name] = {
        count: state.count,
        sum: Math.round(state.sum * 100) / 100,
        avg: state.count > 0 ? Math.round((state.sum / state.count) * 100) / 100 : 0,
        max: Number.isFinite(state.max) ? Math.round(state.max * 100) / 100 : 0,
        p50: MetricsRegistry.percentile(sorted, 0.5),
        p95: MetricsRegistry.percentile(sorted, 0.95),
        p99: MetricsRegistry.percentile(sorted, 0.99),
      }
    }
    return {
      capturedAt: new Date().toISOString(),
      processUptimeMs: Date.now() - this.startedAtMs,
      counters,
      gauges,
      histograms,
    }
  }

  reset(): void {
    this.counters.clear()
    this.gauges.clear()
    this.histograms.clear()
    this.startedAtMs = Date.now()
  }
}

const globalForMetrics = globalThis as unknown as {
  __cbtMetrics?: MetricsRegistry
}

export function cbtMetrics(): MetricsRegistry {
  if (!globalForMetrics.__cbtMetrics) {
    globalForMetrics.__cbtMetrics = new MetricsRegistry()
  }
  return globalForMetrics.__cbtMetrics
}

// ---------------------------------------------------------------------------
// HTTP surface helpers
// ---------------------------------------------------------------------------

function statusClass(status: number): string {
  if (status < 400) return `${Math.floor(status / 100)}xx`
  if (status < 500) return '4xx'
  return '5xx'
}

/**
 * Wrap one API route handler with timing + in-flight accounting. The route
 * name is a short stable label (`cbt.attempt.read`, `cbt.attempt.save`, …)
 * shared by every deployment so dashboards compare like with like.
 *
 * The wrapper never alters behaviour: it records the status code of the
 * returned Response (or 500 for a thrown error, re-thrown unchanged) and
 * the wall-clock duration of the handler.
 */
export async function withHttpMetrics(
  route: string,
  handler: () => Promise<Response>,
): Promise<Response> {
  const registry = cbtMetrics()
  const startedAt = Date.now()
  registry.addGauge('http:inflight', 1)
  try {
    const response = await handler()
    registry.observe(`http:${route}`, Date.now() - startedAt)
    registry.incr(`http:status:${statusClass(response.status)}`)
    return response
  } catch (error) {
    registry.observe(`http:${route}`, Date.now() - startedAt)
    registry.incr('http:status:5xx')
    throw error
  } finally {
    registry.addGauge('http:inflight', -1)
  }
}

export { MetricsRegistry }
