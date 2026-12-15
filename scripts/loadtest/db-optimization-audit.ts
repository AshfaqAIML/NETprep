/**
 * Database optimization audit (Prompt 20 — database optimization reports).
 *
 * Run:
 *   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/netprep_test \
 *   bun scripts/loadtest/db-optimization-audit.ts
 *
 * Produces docs/cbt/performance-reports/db-optimization-audit.json with:
 *
 *  - the PostgreSQL version and the harness's table/index inventory,
 *    including the Prompt 20 additions ([userId, status, startedAt] on
 *    ExamAttempt, the two CbtJob indexes);
 *  - EXPLAIN (ANALYZE, BUFFERS) for the six hot-path queries (attempt read,
 *    active-attempt scan, dashboard history page, expiry sweep, job claim,
 *    published-pool scan) so the report can show every one is index-driven
 *    with no sequential scan over the wide tables;
 *  - pg_stat counters for the touched indexes.
 *
 * The audit runs against the harness database only.
 */

import { PrismaClient } from '@prisma/client'
import { writeReport } from './lib'

type PlanRow = { 'QUERY PLAN': string }

async function explain(db: PrismaClient, sql: string): Promise<{ plan: string[]; error?: string }> {
  try {
    const rows = await db.$queryRawUnsafe<PlanRow[]>(`EXPLAIN (ANALYZE, BUFFERS) ${sql}`)
    return { plan: rows.map((row) => row['QUERY PLAN']) }
  } catch (error) {
    return { plan: [], error: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Index-verification plan: the planner is FORBIDDEN from choosing a
 * sequential scan (standard enable_seqscan=off technique) so the audit can
 * prove every hot query has a viable index access path for the size where
 * seq scans stop being cheap. SET LOCAL is transaction-scoped, so the
 * pinned connection returns to normal planner behaviour afterwards.
 */
async function explainWithIndexes(db: PrismaClient, sql: string): Promise<{ plan: string[]; error?: string }> {
  try {
    const rows = await db.$transaction([
      db.$executeRaw`SET LOCAL enable_seqscan = off`,
      db.$queryRawUnsafe<PlanRow[]>(`EXPLAIN (ANALYZE) ${sql}`),
    ])
    return { plan: (rows[1] as PlanRow[]).map((row) => row['QUERY PLAN']) }
  } catch (error) {
    return { plan: [], error: error instanceof Error ? error.message : String(error) }
  }
}

async function main(): Promise<void> {
  const databaseUrl =
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test'
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } })

  const [version] = await db.$queryRaw<Array<{ version: string }>>`SELECT version()`
  // Fresh statistics so the planner's index choices reflect the current
  // data shape rather than post-migration defaults.
  await db.$executeRawUnsafe(`ANALYZE "ExamAttempt"`)
  await db.$executeRawUnsafe(`ANALYZE "CbtJob"`)
  await db.$executeRawUnsafe(`ANALYZE "Question"`)
  const tables = await db.$queryRaw<
    Array<{ table_name: string; row_estimate: bigint; total_size: bigint }>
  >`
    SELECT c.relname AS table_name, c.reltuples::bigint AS row_estimate,
           pg_total_relation_size(c.oid) AS total_size
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC
    LIMIT 15
  `

  const indexes = await db.$queryRaw<
    Array<{ tablename: string; indexname: string; indexdef: string }>
  >`
    SELECT tablename, indexname, indexdef FROM pg_indexes
    WHERE tablename IN ('ExamAttempt', 'CbtJob', 'Question', 'SecurityAuditLog')
    ORDER BY tablename, indexname
  `

  const plans: Record<string, unknown> = {}

  plans.attemptRead = await explain(
    db,
    `SELECT * FROM "ExamAttempt" WHERE "id" = 'audit-probe-attempt-id' AND "userId" = 'audit-probe-user' LIMIT 1`,
  )
  plans.activeAttempts = await explain(
    db,
    `SELECT "id", "profileCode", "status", "startedAt", "expiresAt", "submittedAt",
            "submittedReason", "score", "maxMarks"
     FROM "ExamAttempt" WHERE "userId" = 'cbt-load-user-1' AND "status" = 'in_progress'
     ORDER BY "startedAt" DESC`,
  )
  plans.dashboardHistoryPage = await explain(
    db,
    `SELECT "id", "profileCode", "status", "startedAt", "submittedAt", "resultJson", "score",
            "maxMarks", "answeredCount", "markedCount", "visitedCount", "totalQuestions",
            "durationSec", "examDefinitionId"
     FROM "ExamAttempt" WHERE "userId" = 'cbt-load-user-1'
     ORDER BY "startedAt" DESC, "id" DESC LIMIT 25 OFFSET 0`,
  )
  plans.expirySweep = await explain(
    db,
    `SELECT * FROM "ExamAttempt" WHERE "status" = 'in_progress' AND "expiresAt" <= now()
     ORDER BY "expiresAt" ASC LIMIT 200`,
  )
  plans.jobClaim = await explain(
    db,
    `SELECT "id" FROM "CbtJob" WHERE "status" = 'queued' AND "nextRunAt" <= now()
     ORDER BY "nextRunAt" ASC LIMIT 10`,
  )
  plans.publishedPool = await explain(
    db,
    `SELECT "id", "paper", "responseType", "gateSection", "syllabusUnit", "topicId",
            "optionA", "optionB", "optionC", "optionD", "correctAnswer", "correctOptions",
            "numericAnswer"
     FROM "Question" WHERE "status" = 'published'
     ORDER BY "paper" ASC, "topicId" ASC, "id" ASC`,
  )

  // Index verification pass — what the planner does when a sequential scan
  // is off the table (the situation at production row counts).
  const indexPlans: Record<string, unknown> = {}
  indexPlans.attemptRead = await explainWithIndexes(
    db,
    `SELECT * FROM "ExamAttempt" WHERE "id" = 'audit-probe-attempt-id' AND "userId" = 'audit-probe-user' LIMIT 1`,
  )
  indexPlans.activeAttempts = await explainWithIndexes(
    db,
    `SELECT "id", "profileCode", "status", "startedAt", "expiresAt", "submittedAt",
            "submittedReason", "score", "maxMarks"
     FROM "ExamAttempt" WHERE "userId" = 'cbt-load-user-1' AND "status" = 'in_progress'
     ORDER BY "startedAt" DESC`,
  )
  indexPlans.dashboardHistoryPage = await explainWithIndexes(
    db,
    `SELECT "id", "profileCode", "status", "startedAt", "submittedAt", "resultJson", "score",
            "maxMarks", "answeredCount", "markedCount", "visitedCount", "totalQuestions",
            "durationSec", "examDefinitionId"
     FROM "ExamAttempt" WHERE "userId" = 'cbt-load-user-1'
     ORDER BY "startedAt" DESC, "id" DESC LIMIT 25 OFFSET 0`,
  )
  indexPlans.expirySweep = await explainWithIndexes(
    db,
    `SELECT * FROM "ExamAttempt" WHERE "status" = 'in_progress' AND "expiresAt" <= now()
     ORDER BY "expiresAt" ASC LIMIT 200`,
  )
  indexPlans.jobClaim = await explainWithIndexes(
    db,
    `SELECT "id" FROM "CbtJob" WHERE "status" = 'queued' AND "nextRunAt" <= now()
     ORDER BY "nextRunAt" ASC LIMIT 10`,
  )
  indexPlans.publishedPool = await explainWithIndexes(
    db,
    `SELECT "id", "paper", "responseType", "gateSection", "syllabusUnit", "topicId",
            "optionA", "optionB", "optionC", "optionD", "correctAnswer", "correctOptions",
            "numericAnswer"
     FROM "Question" WHERE "status" = 'published'
     ORDER BY "paper" ASC, "topicId" ASC, "id" ASC`,
  )

  const indexStats = await db.$queryRaw<
    Array<{ relname: string; indexrelname: string; idx_scan: bigint }>
  >`
    SELECT relname, indexrelname, idx_scan
    FROM pg_stat_user_indexes
    WHERE relname IN ('ExamAttempt', 'CbtJob', 'Question')
    ORDER BY relname, idx_scan DESC
  `

  const audit = {
    capturedAt: new Date().toISOString(),
    database: version.version,
    tables: tables.map((row) => ({
      table: row.table_name,
      rowEstimate: Number(row.row_estimate),
      totalSizeBytes: Number(row.total_size),
    })),
    indexes: indexes.map((row) => ({
      table: row.tablename,
      name: row.indexname,
      definition: row.indexdef,
    })),
    hotQueryPlans: plans,
    indexVerificationPlans: indexPlans,
    indexScans: indexStats.map((row) => ({
      table: row.relname,
      index: row.indexrelname,
      scans: Number(row.idx_scan),
    })),
  }

  const path = writeReport('db-optimization-audit', audit)

  // Console digest: which access path each hot query took.
  console.log(`\n[db-audit] PostgreSQL: ${version.version.split(',')[0]}`)
  for (const [name, result] of Object.entries(plans)) {
    const plan = (result as { plan: string[] }).plan
    const accessLine = plan.find((line) =>
      /Index (Scan|Only Scan) using|Seq Scan on/.test(line),
    )
    const timingLine = plan.find((line) => /Execution Time/.test(line))
    console.log(
      `[db-audit] ${name.padEnd(22)} -> ${accessLine?.trim() ?? 'n/a'}  ${timingLine?.trim() ?? ''}`,
    )
  }
  console.log('[db-audit] index verification (enable_seqscan = off):')
  for (const [name, result] of Object.entries(indexPlans)) {
    const plan = (result as { plan: string[] }).plan
    const accessLine = plan.find((line) =>
      /Index (Scan|Only Scan) using|Bitmap Index Scan on/.test(line),
    )
    console.log(
      `[db-audit] ${name.padEnd(22)} -> ${accessLine?.trim() ?? 'NO INDEX PATH FOUND'}`,
    )
  }
  console.log(`[db-audit] full report: ${path}`)

  await db.$disconnect()
}

main().catch((error) => {
  console.error('[db-audit] FAILED:', error)
  process.exit(1)
})
