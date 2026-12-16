# 31 — CBT Security and Authentication Hardening (Prompt 19)

**Prompt 19 — CBT security and authentication hardening**: conduct a
security-focused implementation and audit of the entire CBT platform:
protect candidate data (authentication, role-based permissions, ownership
checks, session authorization, secure cookies, CSRF, rate limiting, input
validation, request-size limits, audit trails), protect examination
secrets (answer keys, question allocation, candidate responses, active
sessions, result records, import/export), enforce database security (tenant
and ownership checks, no IDOR, no privilege escalation, protected admin
endpoints), implement configurable abuse prevention, and run automated
security tests covering unauthorized session access, answer-key leakage,
privilege escalation and concurrent response conflicts.

This report is the deliverable for that prompt: what was implemented, what
was already true and verified, what remains open, and what a deployment
must configure.

---

## 1. Scope, assets and threat model

**Protected assets.**

| Asset | Storage | Exposure path |
| --- | --- | --- |
| Candidate responses | `ExamAttempt.responsesJson` + HMAC hash chain | `/api/exams/attempts/:id`, autosave, submit, `/api/cbt/v1/sessions/...` |
| Answer keys | `Question.correctAnswer` / `explanation` and the frozen `paperJson` snapshot | question-bank services, attempt start payloads, result payloads |
| Question allocation | `paperJson` frozen at start (Prompt 14/18 selection) | start/resume, v1 sessions |
| Active sessions | `ExamAttempt` rows `status=in_progress` | heartbeat, autosave, resume |
| Result records | `ExamAttempt.resultJson` (snapshot), release policy | `/result`, `/analysis`, dashboard history |
| Identity & roles | `User` rows, NextAuth JWT session cookies | all routes |
| Import/export | `/api/admin/qbank/import|export` | staff only |
| Audit trails | `ExamAuditEvent`, new `SecurityAuditLog` | `audit.read` permission |

**Adversaries.** Anonymous internet scanners; authenticated candidates
probing other candidates' rows (IDOR); authenticated candidates probing
staff surfaces (privilege escalation); credential-stuffing bots; abusive or
buggy clients hammering autosave/start; a hostile website issuing forged
cross-site requests against a logged-in browser (CSRF); a candidate trying
to read answers before the result release; a candidate replaying or racing
a submission.

**Trust boundaries.** Browser (untrusted) → Next.js API routes (enforcement
layer) → services (ownership scoping, release policy) → PostgreSQL (single
tenant, server-only credentials). The portable v1 namespace adds a second
ingress: foreign hosts with HMAC-signed identity assertions (Prompt 18).

---

## 2. The security layer

New module `src/lib/security/`, wired through a single composition point:

| File | Responsibility |
| --- | --- |
| `roles.ts` | Six platform roles + granular permission catalogue + matrix; legacy `admin`/`reviewer`/`student` mapping |
| `guard.ts` | `guardRequest()` pipeline: origin → rate limit → identity → permission → audit; audited denials |
| `errors.ts` | `SecurityHttpError` with stable codes; response mapping incl. `Retry-After` |
| `csrf.ts` | Same-origin enforcement (Origin + `Sec-Fetch-Site`) for unsafe methods; double-submit token primitive |
| `rate-limit.ts` | Sliding-window limiter, per-preset defaults + `RATE_LIMIT_OVERRIDES`, injectable clock |
| `validation.ts` | `readJsonBody()` — Content-Length pre-check, size caps per preset, zod schemas |
| `audit.ts` | `logSecurityEvent()` → `SecurityAuditLog`; salted-HMAC IP hashing, never raw IPs |
| `cookies.ts` | Secure-cookie derivation (`HttpOnly`, `SameSite=Lax`, `Secure`+`__Secure-` in HTTPS production) |
| `schemas` (cbt) | `src/lib/cbt/schemas.ts` — zod contracts for start/save/submit/defect-report payloads |

Every candidate-facing mutation route now flows through `guardRequest` with
its preset and audit action; every administration route flows through
`requireActor`, which gained cross-origin checks, a mutation rate limit and
audited denials on top of the existing role gate.

---

## 3. Control matrix — prompt requirement → implementation → evidence

### Protect candidate data

| Requirement | Implementation | Evidence |
| --- | --- | --- |
| Authentication | NextAuth JWT sessions; credentials + OAuth; bcrypt-12; per-account login lockout (§5) | audit A1, `tests/unit/cbt-security.test.ts` |
| Role-based permissions | Six roles × 29 granular permissions in `roles.ts`; all admin gates permission-checked | audit D, unit matrix tests |
| Ownership checks | Services load attempts scoped `where: { id, userId }`; defect reports re-check `row.userId !== identity.userId` | audit B (404 for every foreign operation) |
| Session authorization | `getServerSessionSafe()` + DB role re-read at gate time; stale token roles never trusted | audit D (promotion/demotion live on next request) |
| Secure cookie handling | Session cookie pinned `HttpOnly`, `SameSite=Lax`; `Secure` + `__Secure-` prefix in HTTPS production via explicit `useSecureCookies` | audit A2/A3; unit cookie tests |
| CSRF protections | Origin/`Sec-Fetch-Site` enforcement on all unsafe methods of cookie-authenticated surfaces; SameSite=Lax cookie; NextAuth CSRF token on auth routes; v1 bearer namespace exempt by design | audit E; unit csrf tests |
| Rate limiting | Sliding-window presets per surface, env-tunable, disable switch | audit F; unit limiter tests |
| Input validation | zod schemas on register, start, save, submit, defect report, v1 writes | audit G; unit validation tests |
| Request-size limits | Per-preset byte caps; Content-Length pre-read + post-read check | audit G (413) |
| Audit trails | `SecurityAuditLog` (append-only, indexed, IP-hashed) for auth, denials, CSRF, abuse, submissions, integrity | audit I |

### Roles (granular, per prompt)

| Role (DB value) | Highlights of the permission set |
| --- | --- |
| Super Administrator (`super_admin`, legacy `admin`) | every permission, incl. `users.manage`, `roles.assign`, bank lifecycle, import/export |
| Examination Administrator (`exam_admin`) | `examdef.read/manage/publish`, `examdef.results.release`, `accommodation.manage`, `analytics.read`, `qbank.read`, test-drive attempts; **no** bank lifecycle/import, **no** `qbank.answerKeys` |
| Question Author (`question_author`) | `qbank.read`, `qbank.answerKeys`, `qbank.author`, `qbank.verify`; **no** review, lifecycle, import, banks |
| Question Reviewer (`question_reviewer`, legacy `reviewer`) | author set + `qbank.review`; **no** lifecycle, import, banks (byte-compatible with Prompt 9) |
| Candidate (`candidate`, legacy `student`) | self-service: catalog, registration, attempts, results, dashboard, revision, defect reports |
| Read-only Analyst (`analyst`) | `analytics.read`, `audit.read`, `examdef.read`, `qbank.read` (rows stripped of answer material); **no** answer keys, no mutations |

The exam-builder administration routes were re-gated from generic
`qbank.*` to the domain-correct permissions (`examdef.manage`, 
`examdef.publish`, `examdef.results.release`, `examdef.read`), which is
what makes the Examination Administrator role real rather than nominal.

### Examination security

| Asset | Protection |
| --- | --- |
| Answer keys | Never in candidate payloads: papers are sanitized (`sanitizePaper`), result review shows keys **after** release policy only; admin list rows stripped by default (`toSafeQuestion`); detail routes require `qbank.answerKeys`; analyst sees `answerKeysIncluded=false` |
| Question allocation | Frozen `paperJson` per attempt (Prompt 14/18); allocation cannot be reshaped by later bank edits; resume always returns the same paper |
| Candidate responses | HMAC hash chain with `baseSaveSeq` optimistic concurrency; stale saves refused 409; tampered chains refuse submission (critical audit event) |
| Active sessions | Server-authoritative clock; heartbeat telemetry; per-candidate concurrency cap (§5); registration and attempt limits for managed exams |
| Result records | `resultJson` snapshot immutability; managed-exam results gated by release policy (`auto`/`manual`/`scheduled`); release action requires `examdef.results.release` |
| Import/export | `qbank.import` permission (super admin only); audited, rate-limited, size-capped |

**Pre-release leak evidence.** The audit recursively scans every
candidate-reachable payload for answer material (`correctAnswer`, `answers`,
`answer`, `answerKey`, `correct`, `explanation`, `solution`): start/resume,
GET attempt, v1 session create, v1 questions — zero findings (98/98).
Client components reference answer text only in legitimately-released
surfaces (staff admin UI, the post-submission result review, the legacy
practice module).

### Database security

- **No IDOR**: every attempt-scoped query is keyed by the resolved user id;
  foreign access is uniformly 404 (attempt, save, submit, result, heartbeat,
  report) — verified live for two real sessions.
- **No privilege escalation**: candidate → admin routes 401; analyst/author
  mutations 403; the database role is re-read at gate time, so JWT claims
  are never authoritative.
- **No unauthorized data modification**: all mutation routes are guarded
  (origin, rate, size, schema, permission); bulk bank operations remain
  behind `qbank.lifecycle`/`qbank.banks`.
- **Protected admin endpoints**: single `requireActor` gate with audited
  denials across ~30 admin routes.

### Abuse prevention (all configurable)

| Control | Default | Environment |
| --- | --- | --- |
| Failed-login lockout (per account) | 10 / 5 min | `RATE_LIMIT_OVERRIDES=auth.login=…` |
| Registration (per IP) | 5 / hour | `auth.register` |
| Attempt start (per IP) | 20 / 10 min | `cbt.attempt.start` |
| Autosave (per IP) | 120 / min | `cbt.attempt.save` |
| Heartbeat | 240 / min | `cbt.heartbeat` |
| Submit | 12 / 10 min | `cbt.submit` |
| Defect reports | 6 / hour | `cbt.report` |
| Admin mutations | 120 / min | `admin.write` |
| v1 writes | 240 / min | `v1.write` |
| Live sessions per candidate | 3 (`0` = off) | `CBT_SESSION_CONCURRENCY` |
| Attempt restriction per managed exam | exam-level `attemptLimit` | exam builder controls |
| Master switch | on | `RATE_LIMIT_ENABLED` |

Suspicious requests (CSRF rejections, rate-limit trips, authorization
denials, oversized bodies, integrity failures) are all logged to
`SecurityAuditLog` with severity and hashed IP. Repeated submissions are
inherently protected: finalization is an atomic `in_progress → submitted`
transition, so a double click or replay returns the stored result and
concurrent conflicts collapse to a single finalization (verified by racing
two submits against the live server).

**Explicit non-claim.** Fullscreen mode and tab-visibility detection are
*telemetry*, not cheating prevention — the prompt forbids claiming
otherwise and this audit does not. A determined candidate with a second
device can always defeat browser-side observation; the platform's
integrity instruments (hash chains, heartbeat gaps, server clock) record
anomalies for human review instead of pretending to prevent them.

---

## 4. Automated security tests

| Suite | Coverage | Result |
| --- | --- | --- |
| `tests/unit/cbt-security.test.ts` (new) | 40 tests: RBAC matrix, legacy mapping, limiter windows/overrides, origin verdicts (incl. preview-gateway shapes), body caps, cookie derivation, IP hashing, 429 headers | **40/40 pass** |
| `scripts/verify-cbt-security.ts` (new) | Live dev server + real NextAuth logins: A–J scenarios above | **98/98 pass** |
| `scripts/verify-cbt-flow.ts` | regression | 82 pass |
| `scripts/verify-cbt-session.ts` | regression | 38 pass |
| `scripts/verify-cbt-dashboard.ts` | regression (ownership + release gate) | 79 pass |
| `scripts/verify-cbt-result-analytics.ts` | regression | 41 pass |
| `scripts/verify-cbt-portable-api.ts` | regression (bearer identity, envelopes) | 37 pass |
| `scripts/verify-cbt-simulator.ts` | regression | 83 pass |
| `scripts/verify-exam-builder.ts` | regression | 75 pass |
| `scripts/verify-qbank-admin.ts` | regression (legacy role semantics preserved) | 42 pass |
| `bun test tests/unit/` | full unit suite | **552 pass / 0 fail** |

The security audit self-cleans: seeded users, attempts, registrations,
defect reports and its audit rows are removed; the spawned dev server is
always killed.

Run:

```
bun test tests/unit/cbt-security.test.ts
bun scripts/verify-cbt-security.ts     # boots the dev server on :3210
```

### 4.1 Hotfix — proxy-tolerant same-origin validation (post-Prompt 25)

**Defect.** Clicking "Proceed to examination" on the sandbox preview
(`preview-chat-*.space-z.ai`) failed with `403 CSRF_ORIGIN_REJECTED —
Cross-origin request rejected`. Root cause, confirmed against the live
gateway: the preview proxy rewrites **both** `Host` and `X-Forwarded-Host`
to an internal upstream name (`…fcapp.run`) and never forwards the public
hostname, so no server-side header carried the origin the browser sent and
the `Origin`-vs-host comparison was structurally impossible.

**Fix** (`src/lib/security/csrf.ts`):

1. `Sec-Fetch-Site: same-origin|none` is now consulted **first** and trusted:
browsers enforce the Fetch-Metadata value themselves and a cross-site page
cannot forge it, so it remains a sound CSRF signal even when every Host
header has been rewritten by a proxy.
2. When `Sec-Fetch-Site` is absent, `Origin` is matched against *every*
hostname the request is known to have been served on — `X-Forwarded-Host`
(all comma-separated values), `Host`, `X-Original-Host` and the request
URL's host — compared as **bare hostnames** (ports ignored; cookies ignore
ports per RFC 6265, so the hostname is the real cookie-sharing forgery
boundary). A proxy forwarding the right host under the wrong scheme or port
no longer rejects legitimate requests; `X-Forwarded-Proto` mismatches are
irrelevant.
3. `same-site`/`cross-site` values without a verifiable `Origin` are still
rejected, and a real cross-site browser request
(`Origin: https://evil.example`, `Sec-Fetch-Site: cross-site`) is still
refused — verified live through the preview gateway.

**Evidence:** 5 new unit tests (40/40 in the suite); live reproduction before
and after via the real preview gateway; full browser end-to-end — dashboard →
instructions → *Proceed to examination* → runner → *Submit* → result — with an
empty browser console (`docs/cbt/qa/evidence/hotfix-*.png`).

---

## 5. Unresolved risks and honest limits

1. **In-memory rate limiting on serverless.** Each warm instance keeps its
   own windows; the effective ceiling is the sum over instances. The limiter
   removes unbounded hammering and yields the audit signal, but a *hard*
   global guarantee needs a platform control (Vercel WAF, an edge
   middleware counter, or a shared store). The per-account login lockout
   keys on the submitted address, which credential-stuffing cannot rotate
   IPs to evade — but it is per-instance too.
2. **Proxy header trust.** Rate limiting and audit key on `x-real-ip` /
   the last `x-forwarded-for` entry. Behind Vercel (which overwrites these
   from the edge) they are trustworthy; a bare self-hosted deployment must
   strip client-supplied values at its own proxy, or the limiter can be
   evaded by header spoofing (the HTTP audit deliberately exercises the
   spoofable path via `x-real-ip` to make the mechanism testable).
3. **Demo-user mode.** With `AUTH_SECRET` unset the platform deliberately
   serves an unauthenticated shared identity for the public practice
   experience. Production deployments must set `AUTH_SECRET` (deployment
   requirement §6); nothing else in the platform distinguishes the mode.
4. **Registration enumeration.** A duplicate email returns an explicit
   409 ("Email already registered"), which reveals account existence. This
   is an accepted UX trade-off, rate-limited to 5/hour/IP; a stricter
   posture would return an opaque success and defer disclosure to email.
5. **Frame-ancestors vs. legacy X-Frame-Options.** Framing is controlled by
   CSP `frame-ancestors` so the embed workspace can accept configured hosts
   while the rest of the app is `frame-ancestors 'self'`. Very old browsers
   that predate CSP 2 frame-ancestors would not be blocked from framing.
6. **Fullscreen/tab-visibility are not anti-cheating** (see the non-claim
   above) — recorded as a permanent limitation, not a defect.
7. **Session concurrency is per-database**, so it is global across
   instances; the default (3) may need tuning for heavy practice users via
   `CBT_SESSION_CONCURRENCY`.

---

## 6. Deployment requirements

- **Database migration**: apply `20261215111700_security_audit_log` with
  `bun run db:migrate:deploy` (or the equivalent in the hosting pipeline)
  when deploying this revision — the security layer writes to the new
  `SecurityAuditLog` table.
- `AUTH_SECRET` — mandatory in production (random, ≥32 bytes). Without it
  the platform runs in demo-user mode with no real accounts.
- HTTPS everywhere; the session cookie automatically gains `Secure` +
  `__Secure-` prefixes in production (HSTS is provided by the hosting
  proxy, e.g. Vercel).
- `AUDIT_IP_SALT` — set a unique random value per environment so hashed IPs
  cannot be correlated across deployments.
- `RATE_LIMIT_ENABLED=true` (default) + presets tuned to expected load via
  `RATE_LIMIT_OVERRIDES`.
- `CBT_SESSION_CONCURRENCY` — set to the examination-policy value for
  sittings (default 3; `0` disables).
- `ADMIN_EMAILS` — the staff allowlist applied at registration and sign-in
  (now actually wired into both paths); otherwise assign roles directly in
  the database (`scripts/promote-admin.ts`).
- `CBT_EMBED_ALLOWED_ORIGINS` — each host that may frame `/embed/cbt`
  (also widens its CSP `frame-ancestors`).
- Keep `CBT_DEMO_ASSERTIONS` unset in production (demo assertion minting
  is development-only by design).
- Run behind a proxy that overwrites `x-forwarded-for`/`x-real-ip` before
  they reach the app (Vercel does), or strip them at your own edge.

---

## 7. Files touched (Prompt 19)

New: `prisma/migrations/20261215111700_security_audit_log`, 
`src/lib/security/{index,roles,errors,audit,csrf,rate-limit,validation,cookies,guard}.ts`,
`src/lib/cbt/schemas.ts`, `tests/unit/cbt-security.test.ts`,
`scripts/verify-cbt-security.ts`, this report.

Hardened: `src/lib/auth/index.ts` (cookie pinning, login lockout + audit,
password policy, ADMIN_EMAILS wiring), `src/app/api/auth/register/route.ts`,
`src/lib/cbt/{http,attempt,attempt-integrity}.ts`, all five candidate
attempt routes, `src/lib/qbank/{admin-auth,route-helpers}.ts`,
`src/app/api/admin/exams/**` (permission re-gating), the two admin question
list routes (permission-based answer-key flag), `src/lib/exam-builder/managed-attempt.ts`
(concurrency gate), `src/lib/cbt/v1/http.ts` + six v1 write routes
(rate limit, size caps), `next.config.ts` (security headers, external
packages), `.env.example` (security section).

The deliverable for this prompt is this report plus the executable
evidence: `bun scripts/verify-cbt-security.ts` → **98/98**.
