import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined
}

/**
 * Neon's pooler can occasionally fail to hand out a connection within the
 * Prisma pool timeout (P2024), especially on the first query after the compute
 * wakes up. The query never reaches the database, so retrying it is safe.
 */
function isPoolTimeout(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2024'
  )
}

// ---------------------------------------------------------------------------
// Connection pooling (Prompt 20)
//
// Prisma derives its connection pool from the `connection_limit` /
// `pool_timeout` query parameters of DATABASE_URL. Tuning them via
// environment variables is deliberately OPT-IN (`CBT_PG_CONNECTION_LIMIT`,
// `CBT_PG_POOL_TIMEOUT_MS`): the production URL keeps whatever the platform
// provider hands it (Neon's pooled connection string already carries the
// right limit for serverless), while the standalone worker / a dedicated
// performance run pins an explicit limit matching the host's capacity.
//
// Parameters are never duplicated and unknown URLs are passed through
// untouched. Prisma consumes these parameters client-side (they are stripped
// before anything reaches PostgreSQL), so appending them is safe for any
// `postgresql://` URL.
// ---------------------------------------------------------------------------

export interface DatabaseUrlTuning {
  connectionLimit?: number
  poolTimeoutMs?: number
}

function hasQueryParam(url: string, name: string): boolean {
  const query = url.split('?')[1] ?? ''
  return query
    .split('&')
    .some((pair) => pair.split('=')[0] === name)
}

/** Pure helper (unit-tested): append Prisma pool parameters to a DATABASE_URL. */
export function tuneDatabaseUrl(
  url: string | undefined,
  tuning: DatabaseUrlTuning,
): string | undefined {
  if (!url || !url.startsWith('postgres')) return url
  let tuned = url
  if (
    typeof tuning.connectionLimit === 'number' &&
    Number.isFinite(tuning.connectionLimit) &&
    tuning.connectionLimit > 0 &&
    !hasQueryParam(tuned, 'connection_limit')
  ) {
    tuned += `${tuned.includes('?') ? '&' : '?'}connection_limit=${Math.floor(tuning.connectionLimit)}`
  }
  if (
    typeof tuning.poolTimeoutMs === 'number' &&
    Number.isFinite(tuning.poolTimeoutMs) &&
    tuning.poolTimeoutMs > 0 &&
    !hasQueryParam(tuned, 'pool_timeout')
  ) {
    tuned += `${tuned.includes('?') ? '&' : '?'}pool_timeout=${Math.floor(tuning.poolTimeoutMs)}`
  }
  return tuned
}

function positiveIntEnv(name: string): number | undefined {
  const raw = Number(process.env[name])
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : undefined
}

function applyPoolTuning(): void {
  const tuning: DatabaseUrlTuning = {
    connectionLimit: positiveIntEnv('CBT_PG_CONNECTION_LIMIT'),
    poolTimeoutMs: positiveIntEnv('CBT_PG_POOL_TIMEOUT_MS'),
  }
  if (tuning.connectionLimit === undefined && tuning.poolTimeoutMs === undefined) return
  const tuned = tuneDatabaseUrl(process.env.DATABASE_URL, tuning)
  if (tuned && tuned !== process.env.DATABASE_URL) {
    // Must happen before the PrismaClient constructor resolves its
    // datasource — this module is the single construction point.
    process.env.DATABASE_URL = tuned
  }
}

applyPoolTuning()

function createPrismaClient() {
  return new PrismaClient({
    log:
      process.env.PRISMA_LOG_QUERIES === '1'
        ? ['query', 'warn', 'error']
        : ['warn', 'error'],
  }).$extends({
    query: {
      async $allOperations({ args, query }) {
        for (let attempt = 1; ; attempt += 1) {
          try {
            return await query(args)
          } catch (error) {
            if (attempt >= 3 || !isPoolTimeout(error)) throw error
            await new Promise((resolve) => setTimeout(resolve, attempt * 500))
          }
        }
      },
    },
  })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
