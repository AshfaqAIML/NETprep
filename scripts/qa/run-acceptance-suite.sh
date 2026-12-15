#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Prompt 23 — acceptance suite orchestrator.
#
# Runs the full QA gate chain with evidence capture into
# docs/cbt/qa/evidence/. Usage:
#
#   scripts/qa/run-acceptance-suite.sh [phase]
#
#   phases: static    tsc + eslint + unit tests
#           gates-a   profile/content/flow/bank gates
#           gates-b   builder/dashboard/analytics/simulator/portable/
#                     resilience/security/admin/accessibility gates
#           migration fresh-database migrate-deploy test
#           build     production build (prisma generate + next build)
#           load      load scenarios (100 + 500 candidates, 45 s steady)
#           chaos     reliability chaos scenarios (needs the build)
#           all       everything above, in order (default)
#
# Preconditions:
#   - DATABASE_URL exported by this script (harness PostgreSQL on 5433);
#   - the long-running preview dev server on :3000 must be STOPPED before
#     gates-b (the security/admin gates spawn their own dev server, and two
#     `next dev` processes cannot share the .next/dev lock);
#   - chaos SIGSTOPs the postmaster briefly — nothing else should depend on
#     the database during that phase.
# ---------------------------------------------------------------------------

set -u

cd "$(dirname "$0")/../.."
export DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/netprep_test"
export DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:5433/netprep_test"

EVID="docs/cbt/qa/evidence"
SUMMARY="$EVID/acceptance-summary.txt"
mkdir -p "$EVID"

PHASE="${1:-all}"
FAILS=0
declare -a RESULTS=()

note() {
  printf '%s\n' "$*" | tee -a "$SUMMARY"
}

run() {
  local name="$1"
  shift
  note ""
  note "=== $name ==="
  if "$@" >"$EVID/$name.txt" 2>&1; then
    RESULTS+=("PASS  $name")
    note "PASS  $name"
  else
    RESULTS+=("FAIL  $name  (see $EVID/$name.txt)")
    FAILS=$((FAILS + 1))
    note "FAIL  $name  (see $EVID/$name.txt)"
  fi
  # Keep the tail visible on the console as well as in the evidence file.
  tail -n 3 "$EVID/$name.txt" | sed 's/^/    | /' | tee -a "$SUMMARY"
}

phase_static() {
  # Acceptance bar (Prompt 19-22): src/ and tests/ typecheck clean under
  # tsc. The full-repo output is preserved as evidence; the Bun-specific
  # scripts/ + examples/ type noise is a documented residual (those files
  # run under bun, never through the tsc build).
  note ""
  note "=== tsc (acceptance scope: src/ + tests/) ==="
  npx tsc --noEmit >"$EVID/tsc.txt" 2>&1
  if grep -E '^(src|tests)/' "$EVID/tsc.txt" >/dev/null; then
    RESULTS+=("FAIL  tsc-src-scope")
    note "FAIL  tsc-src-scope (errors inside src/ or tests/ — see $EVID/tsc.txt)"
    FAILS=$((FAILS + 1))
  else
    RESULTS+=("PASS  tsc-src-scope")
    note "PASS  tsc-src-scope (src/ and tests/ clean; full repo output in $EVID/tsc.txt)"
  fi
  run eslint npm run lint
  run unit-tests bun test tests/unit/
}

phase_gates_a() {
  run gate-exam-profiles     bun scripts/verify-exam-profiles.ts
  run gate-data-foundation  bun scripts/verify-cbt-data-foundation.ts
  run gate-cbt-content      bun scripts/verify-cbt-content.ts
  run gate-cbt-flow         bun scripts/verify-cbt-flow.ts
  run gate-cbt-interface    bun scripts/verify-cbt-interface.ts
  run gate-cbt-session      bun scripts/verify-cbt-session.ts
  run gate-cbt-scoring      bun scripts/verify-cbt-scoring.ts
  run gate-ugc-bank         bun scripts/verify-ugc-bank.ts
  run gate-gate-cs-bank     bun scripts/verify-gate-cs-bank.ts
  run gate-gate-da-bank     bun scripts/verify-gate-da-bank.ts
  run gate-qbank-admin      bun scripts/verify-qbank-admin.ts
  run gate-expansion        bun scripts/verify-expansion-pipeline.ts
}

phase_gates_b() {
  run gate-exam-builder     bun scripts/verify-exam-builder.ts
  run gate-cbt-dashboard    bun scripts/verify-cbt-dashboard.ts
  run gate-result-analytics bun scripts/verify-cbt-result-analytics.ts
  run gate-cbt-simulator    bun scripts/verify-cbt-simulator.ts
  run gate-portable-api     bun scripts/verify-cbt-portable-api.ts
  run gate-resilience       bun scripts/verify-cbt-resilience.ts
  run gate-security         bun scripts/verify-cbt-security.ts
  run gate-admin-dashboard  bun scripts/verify-cbt-admin-dashboard.ts
  run gate-accessibility    bun scripts/verify-cbt-accessibility.ts
}

phase_migration() {
  run migration-test node scripts/qa/migration-fresh-db.cjs
}

phase_build() {
  run production-build bun run build
}

phase_load() {
  run loadtest-100 bun scripts/loadtest/run-loadtest.ts --candidates 100 --steady-sec 45
  run loadtest-500 bun scripts/loadtest/run-loadtest.ts --candidates 500 --steady-sec 45
}

phase_chaos() {
  run chaos-reliability bun scripts/loadtest/run-chaos.ts
}

summarize() {
  note ""
  note "================ ACCEPTANCE SUMMARY ================"
  for line in "${RESULTS[@]}"; do note "$line"; done
  note "===================================================="
  note "phases: ${PHASE}   failures: ${FAILS}"
  if [ "$FAILS" -gt 0 ]; then
    exit 1
  fi
}

: > "$SUMMARY"
note "NETPrep CBT acceptance suite — started $(date -u +'%Y-%m-%dT%H:%M:%SZ')"
note "database: ${DATABASE_URL}"

case "$PHASE" in
  static)    phase_static ;;
  gates-a)   phase_gates_a ;;
  gates-b)   phase_gates_b ;;
  migration) phase_migration ;;
  build)     phase_build ;;
  load)      phase_load ;;
  chaos)     phase_chaos ;;
  all)
    phase_static
    phase_gates_a
    phase_gates_b
    phase_migration
    phase_build
    phase_load
    phase_chaos
    ;;
  *)
    echo "unknown phase: $PHASE" >&2
    exit 2
    ;;
esac

summarize
