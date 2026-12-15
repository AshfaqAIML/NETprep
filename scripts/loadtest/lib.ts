/**
 * Load-test driver library (Prompt 20 — load-test scripts).
 *
 * Shared machinery for the CBT performance scenarios:
 *
 *  - production-server lifecycle: spawns the real standalone Next.js build
 *    (`.next/standalone/server.js`) on a private port against the harness
 *    PostgreSQL (5433) — production databases are never touched;
 *  - candidate seeding: users are created directly in the harness DB with a
 *    low-cost bcrypt hash (cost 4). This is deliberate: seeding is
 *    infrastructure, not the system under test, and full-cost password
 *    hashing belongs to the login endpoint's own measurements, not to the
 *    navigation/save SLOs;
 *  - real authentication: every candidate logs in through the actual NextAuth
 *    credentials flow (CSRF + callback), so the measured requests carry the
 *    same JWT cookies a browser would;
 *  - latency accounting: per-endpoint samples with p50/p95/p99 from the
 *    CLIENT's point of view (the honest number), plus the server's own
 *    per-route metrics from /api/cbt/ops/metrics (where the time goes);
 *  - database observation: pg_stat_activity / pg_stat_database snapshots
 *    around each phase, so the report can show PostgreSQL stayed healthy.
 *
 * The per-IP rate limits are deliberately overridden on the load-test server
 * (all candidates share 127.0.0.1): the limiter is a per-IP abuse guard, and
 * the load test measures the examination engine, not the throttle. The
 * production-relevant consequence (a single NAT/campus proxy fronting many
 * candidates) is documented in the performance report.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'

export const PROJECT_ROOT = path.resolve(__dirname, '..', '..')
export const REPORTS_DIR = path.join(PROJECT_ROOT, 'docs', 'cbt', 'performance-reports')

export const LOAD_PASSWORD = 'LoadTest-2026!'
/** bcrypt cost for synthetic candidates — seeding is infrastructure, not SUT. */
export const SEED_BCRYPT_ROUNDS = 4

export interface LoadServerEnv {
  port: number
  databaseUrl: string
}

export function loadBase(port: number): string {
  return `http://127.0.0.1:${port}`
}

// ---------------------------------------------------------------------------
// Server lifecycle
// ---------------------------------------------------------------------------

export interface SpawnedServer {
  child: ChildProcess
  stop: () => void
  url: string
  env: Record<string, string>
}

export async function startStandaloneServer(options: LoadServerEnv): Promise<SpawnedServer> {
  const { port, databaseUrl } = options
  const base = loadBase(port)
  const env: Record<string, string> = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port),
    HOSTNAME: '127.0.0.1',
    DATABASE_URL: databaseUrl,
    DIRECT_URL: databaseUrl,
    NEXTAUTH_URL: base,
    NEXT_PUBLIC_APP_URL: base,
    AUTH_SECRET: 'load-test-auth-secret-not-for-production',
    // The integrity chains are HMAC-signed with CBT_INTEGRITY_SECRET ??
    // AUTH_SECRET. Pin the dedicated key EXPLICITLY for the spawned server
    // and forward the gate's value when set, so an ambient AUTH_SECRET in
    // the harness environment (.env) can never desynchronise the signer
    // and the verifier (Prompt 23 finding: the admin gate's HTTP
    // recalculation failed once AUTH_SECRET appeared in .env).
    CBT_INTEGRITY_SECRET:
      process.env.CBT_INTEGRITY_SECRET ?? 'load-test-auth-secret-not-for-production',
    CBT_OPS_SECRET: 'load-test-ops-secret',
    CRON_SECRET: 'load-test-cron-secret',
    // Load-test lifting of the per-IP abuse limits (see file comment).
    RATE_LIMIT_OVERRIDES: [
      'cbt.attempt.start=20000,600',
      'cbt.attempt.save=1000000,60',
      'cbt.heartbeat=2000000,60',
      'cbt.submit=20000,600',
      'auth.login=200000,300',
    ].join(';'),
    // Keep request-level chatter out of the server log during measurement.
    CBT_LOG_LEVEL: 'warn',
    // The harness Postgres is a local single node: bound the Prisma pool so
    // 5 000 candidates cannot open 5 000 backends (they would not fit).
    CBT_PG_CONNECTION_LIMIT: '40',
    CBT_POOL_CACHE_TTL_MS: '30000',
  }

  const logFile = path.join(PROJECT_ROOT, `server-loadtest-${port}.log`)
  const { openSync } = await import('node:fs')
  const out = openSync(logFile, 'a')
  const child = spawn('node', [path.join(PROJECT_ROOT, '.next', 'standalone', 'server.js')], {
    env: env as unknown as NodeJS.ProcessEnv,
    stdio: ['ignore', out, out],
  })
  child.unref()

  const ok = await waitForHealth(base, 90_000)
  if (!ok) {
    try {
      child.kill('SIGKILL')
    } catch {
      // already gone
    }
    throw new Error(`Standalone server did not become healthy on :${port} (see ${logFile})`)
  }
  return {
    child,
    url: base,
    env,
    stop: () => {
      try {
        child.kill('SIGKILL')
      } catch {
        // already gone
      }
    },
  }
}

export async function waitForHealth(base: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/api/health`, {
        signal: AbortSignal.timeout(3000),
      })
      if (response.ok) return true
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  return false
}

// ---------------------------------------------------------------------------
// Candidate accounts
// ---------------------------------------------------------------------------

export function candidateEmail(index: number): string {
  return `cbt-load-${index}@netprep.invalid`
}

export interface Candidate {
  index: number
  email: string
  userId: string
  password: string
  sessionCookie: string | null
}

/**
 * Seed candidate rows directly (infrastructure, not SUT). Existing rows are
 * kept so successive scenarios reuse the same accounts — logins dominate
 * seeding cost and the account set is nested across scenario sizes.
 */
export async function seedCandidates(
  db: import('@prisma/client').PrismaClient,
  count: number,
): Promise<Candidate[]> {
  const existing = await db.user.findMany({
    where: { email: { startsWith: 'cbt-load-' } },
    select: { id: true, email: true },
  })
  const byEmail = new Map(existing.map((row) => [row.email, row.id]))
  const missing: number[] = []
  for (let index = 0; index < count; index += 1) {
    if (!byEmail.has(candidateEmail(index))) missing.push(index)
  }

  if (missing.length > 0) {
    const passwordHash = bcrypt.hashSync(LOAD_PASSWORD, SEED_BCRYPT_ROUNDS)
    for (let chunkStart = 0; chunkStart < missing.length; chunkStart += 500) {
      const chunk = missing.slice(chunkStart, chunkStart + 500)
      await db.user.createMany({
        data: chunk.map((index) => ({
          id: `cbt-load-user-${index}`,
          name: `Load Candidate ${index}`,
          email: candidateEmail(index),
          passwordHash,
          emailVerified: new Date(),
        })),
        skipDuplicates: true,
      })
    }
    // createMany does not return ids — re-read.
    const seeded = await db.user.findMany({
      where: { email: { startsWith: 'cbt-load-' } },
      select: { id: true, email: true },
    })
    for (const row of seeded) byEmail.set(row.email, row.id)
  }

  const candidates: Candidate[] = []
  for (let index = 0; index < count; index += 1) {
    const email = candidateEmail(index)
    const userId = byEmail.get(email)
    if (!userId) throw new Error(`Seeding missed candidate ${email}`)
    candidates.push({
      index,
      email,
      userId,
      password: LOAD_PASSWORD,
      sessionCookie: null,
    })
  }
  return candidates
}

// ---------------------------------------------------------------------------
// HTTP helpers (real browser-equivalent flows)
// ---------------------------------------------------------------------------

function cookiesFrom(response: Response): string {
  const getSetCookie = (response.headers as unknown as {
    getSetCookie?: () => string[]
  }).getSetCookie?.() ?? [response.headers.get('set-cookie')].filter(Boolean) as string[]
  return getSetCookie
}

/** Full NextAuth credentials login, exactly as a browser performs it. */
export async function loginCandidate(
  base: string,
  email: string,
  password: string,
): Promise<{ cookie: string | null }> {
  const csrfResponse = await fetch(`${base}/api/auth/csrf`, {
    signal: AbortSignal.timeout(10_000),
  })
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string }
  const csrfCookie = cookiesFrom(csrfResponse)
    .map((line) => line.split(';')[0])
    .find((pair) => pair.startsWith('next-auth.csrf-token='))

  const loginResponse = await fetch(`${base}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      ...(csrfCookie ? { cookie: csrfCookie } : {}),
    },
    body: new URLSearchParams({
      csrfToken,
      callbackUrl: `${base}/`,
      json: 'true',
      email,
      password,
    }),
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  })
  const sessionCookie = cookiesFrom(loginResponse)
    .map((line) => line.split(';')[0])
    .find((pair) => pair.startsWith('next-auth.session-token=')) ?? null
  return { cookie: sessionCookie }
}

export interface RequestResult {
  status: number
  durationMs: number
  ok: boolean
  aborted: boolean
  body?: unknown
}

export async function authedRequest(
  base: string,
  cookie: string,
  method: 'GET' | 'POST' | 'PATCH',
  route: string,
  options: { body?: unknown; timeoutMs?: number } = {},
): Promise<RequestResult> {
  const startedAt = Date.now()
  try {
    const response = await fetch(`${base}${route}`, {
      method,
      headers: {
        cookie,
        origin: base,
        'content-type': 'application/json',
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 12_000),
    })
    const durationMs = Date.now() - startedAt
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = undefined
    }
    return { status: response.status, durationMs, ok: response.ok, aborted: false, body }
  } catch (error) {
    return {
      status: 0,
      durationMs: Date.now() - startedAt,
      ok: false,
      aborted: true,
      body: error instanceof Error ? error.name : String(error),
    }
  }
}

// ---------------------------------------------------------------------------
// Latency statistics
// ---------------------------------------------------------------------------

export class LatencyStats {
  private readonly samples: number[] = []

  record(durationMs: number): void {
    this.samples.push(durationMs)
  }

  get count(): number {
    return this.samples.length
  }

  static percentile(sorted: number[], fraction: number): number {
    if (sorted.length === 0) return 0
    const rank = Math.max(1, Math.ceil(fraction * sorted.length))
    return sorted[Math.min(rank, sorted.length) - 1]
  }

  summary(): { count: number; p50: number; p95: number; p99: number; max: number; avg: number } {
    const sorted = [...this.samples].sort((a, b) => a - b)
    const sum = this.samples.reduce((total, value) => total + value, 0)
    return {
      count: this.samples.length,
      p50: LatencyStats.percentile(sorted, 0.5),
      p95: LatencyStats.percentile(sorted, 0.95),
      p99: LatencyStats.percentile(sorted, 0.99),
      max: sorted.length > 0 ? sorted[sorted.length - 1] : 0,
      avg: this.samples.length > 0 ? Math.round((sum / this.samples.length) * 10) / 10 : 0,
    }
  }
}

export interface EndpointTally {
  ok: number
  error: number
  statusBreakdown: Record<string, number>
}

export class ScenarioRecorder {
  readonly latencies = new Map<string, LatencyStats>()
  readonly tallies = new Map<string, EndpointTally>()

  record(label: string, result: RequestResult): void {
    let latency = this.latencies.get(label)
    if (!latency) {
      latency = new LatencyStats()
      this.latencies.set(label, latency)
    }
    let tally = this.tallies.get(label)
    if (!tally) {
      tally = { ok: 0, error: 0, statusBreakdown: {} }
      this.tallies.set(label, tally)
    }
    if (result.ok) {
      tally.ok += 1
      latency.record(result.durationMs)
    } else {
      tally.error += 1
      const key = result.aborted ? 'timeout/abort' : String(result.status)
      tally.statusBreakdown[key] = (tally.statusBreakdown[key] ?? 0) + 1
    }
  }

  summary(): Record<string, unknown> {
    const out: Record<string, unknown> = {}
    for (const [label, latency] of this.latencies) {
      const tally = this.tallies.get(label)
      out[label] = {
        ...latency.summary(),
        ok: tally?.ok ?? 0,
        errors: tally?.error ?? 0,
        errorDetail: tally?.statusBreakdown ?? {},
      }
    }
    return out
  }
}

// ---------------------------------------------------------------------------
// Database observation
// ---------------------------------------------------------------------------

export interface DbSnapshot {
  connectionsActive: number
  connectionsIdle: number
  connectionsTotal: number
  xactCommit: number
  xactRollback: number
  databaseSizeBytes: number
}

export async function dbSnapshot(db: import('@prisma/client').PrismaClient): Promise<DbSnapshot> {
  const [activity, stats] = await Promise.all([
    db.$queryRaw<Array<{ state: string | null; count: bigint }>>`
      SELECT state, count(*)::bigint AS count FROM pg_stat_activity
      WHERE datname = 'netprep_test' GROUP BY state
    `,
    db.$queryRaw<
      Array<{ xact_commit: bigint; xact_rollback: bigint; blks_read: bigint }>
    >`
      SELECT xact_commit, xact_rollback, blks_read
      FROM pg_stat_database WHERE datname = 'netprep_test'
    `,
  ])
  const sizeRows = await db.$queryRaw<Array<{ size: bigint }>>`
    SELECT pg_database_size('netprep_test')::bigint AS size
  `
  const byState = new Map(activity.map((row) => [row.state ?? 'null', Number(row.count)]))
  return {
    connectionsActive: byState.get('active') ?? 0,
    connectionsIdle: byState.get('idle') ?? 0,
    connectionsTotal: [...byState.values()].reduce((a, b) => a + b, 0),
    xactCommit: Number(stats[0]?.xact_commit ?? 0),
    xactRollback: Number(stats[0]?.xact_rollback ?? 0),
    databaseSizeBytes: Number(sizeRows[0]?.size ?? 0),
  }
}

// ---------------------------------------------------------------------------
// Report writing
// ---------------------------------------------------------------------------

export function writeReport(name: string, payload: unknown): string {
  mkdirSync(REPORTS_DIR, { recursive: true })
  const jsonPath = path.join(REPORTS_DIR, `${name}.json`)
  writeFileSync(jsonPath, JSON.stringify(payload, null, 2))
  return jsonPath
}

export function hostFacts(): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberate late require inside the bun-run load-test harness
  const os = require('node:os') as typeof import('node:os')
  return {
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model ?? 'unknown',
    totalMemBytes: os.totalmem(),
    node: process.version,
    platform: `${os.type()} ${os.release()}`,
  }
}
