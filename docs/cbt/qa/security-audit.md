# Prompt 23 — Security Audit (acceptance re-run)

Status: **PASS** — the full Prompt 19 security surface re-verified on
2026-12-15 (`docs/cbt/qa/evidence/gate-security.txt`, **98/98 checks**,
real NextAuth credential logins against a live server with an enabled
`AUTH_SECRET`), plus the platform-wide audit trail and header checks.

## 1. Audit categories and results

| Category | Checks | Result |
| --- | --- | --- |
| A. Session issuance — HttpOnly SameSite=Lax cookie on login; wrong password never mints; per-account lockout refuses even the correct password past the budget | gate A | PASS |
| B. Unauthorized access (IDOR) — candidate B cannot read/save/submit/review/report candidate A's attempt (404, no existence leak) | gate B | PASS |
| C. Answer-key leakage — start/resume/v1-session payloads never carry answer material before release (recursive key scan) | gate C | PASS |
| D. Privilege escalation — candidate → admin routes 401; analyst read-only; author cannot publish/release; exam admin manages exams but not the bank; legacy roles keep exactly their historical rights; live sessions pick up DB role changes | gate D | PASS |
| E. CSRF — cross-origin `Origin`/`Sec-Fetch-Site` unsafe requests 403; same-origin and non-browser requests pass | gate E | PASS |
| F. Abuse prevention — register/login/attempt-start rate limits trip with 429 + Retry-After; session-concurrency cap (3 live attempts) returns 409 | gate F | PASS |
| G. Payload hygiene — oversized bodies refused unread (413); invalid bodies fail validation (400) | gate G | PASS |
| H. Submission integrity — concurrent double submits collapse to one result (idempotent, identical score); stale autosave sequences refused 409 STALE_SAVE_SEQ | gate H | PASS |
| I. Audit trail — every category writes `SecurityAuditLog` rows (auth, authorization, csrf, abuse, exams) with no raw IPs | gate I | PASS |
| J. Security headers — nosniff, referrer policy, permissions policy, CSP frame-ancestors platform-wide; `/embed/cbt` honors `CBT_EMBED_ALLOWED_ORIGINS` | gate J + `next.config.ts` | PASS |

Unit layer: `unit-tests.txt` includes `cbt-security.test.ts`,
`qbank-admin-auth.test.ts` (role resolution, allowlist re-application at
sign-in) and `cbt-performance.test.ts` redaction tests (credential-shaped
keys never reach logs).

## 2. Findings from this acceptance pass

### Q-23-1/Q-23-2 — environment hardening (fixed, severity: critical for the deployment, not the code)

Two environment gaps were found while bringing the live preview up; both
are operational findings, not code defects, and both are now closed:

1. **Missing `AUTH_SECRET`** left the NextAuth surface disabled (503) and
   the app silently in demo-user mode. Local `.env` now pins a secret and
   `AUTH_TRUST_HOST` (the preview gateway sends a non-local `Host`
   header); `.env.example` documents both. Production deployments set
   `AUTH_SECRET` via the hosting provider.
2. **Env precedence**: a stale `DATABASE_URL` exported in the hosting
   shell silently shadowed `.env` (Next.js never overrides existing
   process env). Deployment runbooks must export the real database URL or
   ensure it is unset. Documented in the release-readiness report §4.

### Q-23-4 — integrity key desynchronisation in the test harness (fixed, severity: medium — test-only)

`integritySecret()` derives the response-chain HMAC key as
`CBT_INTEGRITY_SECRET ?? AUTH_SECRET ?? dev-fallback`. The QA gates spawn
the production standalone server with a **hardcoded** load-test
`AUTH_SECRET`, while the gate processes relied on `AUTH_SECRET ??=` — so
the moment `.env` legitimately gained an `AUTH_SECRET`, the gate's
signer and the spawned server's verifier used different keys and the
admin gate's audited HTTP recalculation failed the integrity check
(`docs/cbt/qa/evidence/gate-admin-dashboard.txt` first run).

Fix: the dedicated `CBT_INTEGRITY_SECRET` is now pinned explicitly by
every gate driver and **forwarded by `startStandaloneServer`**
(`scripts/loadtest/lib.ts`), decoupling the integrity chain from the
ambient auth secret. Post-fix evidence: `gate-admin-dashboard.txt`
(57/57) and `chaos-reliability.txt` (26/26).

No production path is affected: production runs a single process with a
single key; the desync could only occur between a driver process and a
separately-spawned test server.

## 3. Production security posture

- Session cookies: HttpOnly, SameSite=Lax, `Secure` + `__Secure-` prefix
  on HTTPS deployments (`src/lib/security/cookies.ts` derives the mode
  from NODE_ENV + configured origins — verified by unit tests).
- Credentials login: per-account lockout, rate-limited, fully audited;
  `ADMIN_EMAILS` allowlist re-applied at sign-in.
- All CBT write paths demand ownership (attempt owner checks) and a
  fresh session; anonymous/foreign requests are denied (re-verified in
  `gate-admin-dashboard.txt` §H: candidates denied the dashboard,
  register and recalculation; anonymous denied everywhere).
- The QA fixture accounts created for the browser journey
  (`qa.admin@netprep.test`, `qa.candidate@netprep.test`) live only in
  the harness database.

**Verdict: no open security defects; release-ready from the security
standpoint.**
