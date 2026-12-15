/**
 * Data-migration acceptance test (Prompt 23).
 *
 * Run: node scripts/qa/migration-fresh-db.cjs
 *
 * Proves the shipped Prisma migration chain applies cleanly from zero:
 *
 *   1. create a scratch database on the harness PostgreSQL (5433);
 *   2. run `prisma migrate deploy` against it (production deployment path,
 *      exactly what `db:migrate:deploy` runs on release);
 *   3. verify every migration row is finished and the expected table set
 *      exists;
 *   4. drop the scratch database.
 *
 * The harness server is never restarted — only the scratch database is
 * created and dropped. Evidence: the stdout is captured by the acceptance
 * suite into docs/cbt/qa/evidence/migration-test.txt.
 */

/* Plain CommonJS: `require` is the correct module system for a .cjs script
 * executed by node outside the Next.js/TS toolchain. */
/* eslint-disable @typescript-eslint/no-require-imports */

const { Client } = require(
  '/home/z/my-project/dbtest-harness/node_modules/pg',
)
const { execFileSync } = require('node:child_process')
const path = require('node:path')

const REPO = path.resolve(__dirname, '..', '..')
const SERVER_URL =
  process.env.QA_MIGRATION_ADMIN_URL ??
  'postgresql://postgres:postgres@127.0.0.1:5433/postgres'
const SCRATCH = 'netprep_qa_migrate'
const SCRATCH_URL = `postgresql://postgres:postgres@127.0.0.1:5433/${SCRATCH}`

async function dropDatabase(admin, name) {
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)
  } catch {
    // PG < 13 has no WITH (FORCE): terminate backends, then drop.
    await admin.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [name],
    )
    await admin.query(`DROP DATABASE IF EXISTS "${name}"`)
  }
}

async function main() {
  let failed = 0
  const check = (ok, label) => {
    console.log(`${ok ? '  ok   ' : '  FAIL '}${label}`)
    if (!ok) failed += 1
  }

  const admin = new Client({ connectionString: SERVER_URL })
  await admin.connect()
  await dropDatabase(admin, SCRATCH)
  await admin.query(`CREATE DATABASE "${SCRATCH}"`)
  await admin.end()

  try {
    const out = execFileSync(
      path.join(REPO, 'node_modules', '.bin', 'prisma'),
      ['migrate', 'deploy'],
      {
        cwd: REPO,
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: SCRATCH_URL },
      },
    )
    console.log(out.trimEnd())

    const appliedCount = (out.match(/Applying migration `[^`]+`/g) ?? []).length
    check(
      out.includes('migrations have been applied') ||
        out.includes('have already been applied') ||
        appliedCount > 0,
      'migrate deploy reached completion',
    )

    const verify = new Client({ connectionString: SCRATCH_URL })
    await verify.connect()

    const { rows: migrations } = await verify.query(
      `SELECT migration_name, finished_at IS NOT NULL AS done FROM _prisma_migrations ORDER BY migration_name`,
    )
    check(migrations.length >= 9, `${migrations.length} migration rows recorded`)
    check(
      migrations.every((row) => row.done),
      'every migration row is marked finished',
    )

    const { rows: tables } = await verify.query(
      `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_name NOT LIKE '_prisma%'`,
    )
    // prisma/schema.prisma maps exactly 51 models; the acceptance bar is
    // exact so any schema change must consciously update this check.
    check(tables[0].n === 51, `${tables[0].n} application tables created (schema has 51 models)`)

    const { rows: auditCols } = await verify.query(
      `SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name = 'SecurityAuditLog'`,
    )
    check(auditCols[0].n > 0, 'SecurityAuditLog (latest migration) exists')

    await verify.end()
  } finally {
    const cleanup = new Client({ connectionString: SERVER_URL })
    await cleanup.connect()
    await dropDatabase(cleanup, SCRATCH)
    await cleanup.end()
    console.log('  ok   scratch database dropped')
  }

  if (failed > 0) {
    console.error(`migration test FAILED (${failed} checks)`)
    process.exit(1)
  }
  console.log('migration test passed')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
