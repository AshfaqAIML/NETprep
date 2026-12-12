# 10 — Security Architecture for the Unified CBT System

**Scope:** Threat model, identity, authorization, exam integrity, embedding security, data protection and audit for the CBT subsystem. Grounded in audit findings (01 §5, §12, §13): admin routes are currently public, NextAuth is misconfigured live, no rate limiting exists, and the CBT API is failing in production — this document turns those findings into explicit controls.

---

## 1. Assets to protect

| Asset | Sensitivity | Where |
|---|---|---|
| Answer keys (pre-submission) | Critical | `paperJson` in `ExamAttempt` (server only) |
| Candidate responses / partial answers | High | `responsesJson` |
| Results & analytics | High | `resultJson`, denormalized counters |
| Question banks (IP) | High | `Question` rows, `content/*` sources |
| Exam pattern configurations | Medium (integrity-critical) | `ExamProfileRecord` |
| Identity & PII (names, emails, roll numbers) | High | `User`, `UserProfile`, `ExamAttempt.candidate*` |
| Session tokens / embed secrets | Critical | cookies, host secrets |

## 2. Threat model (STRIDE, CBT-scoped)

| Threat | Vector | Control (section) |
|---|---|---|
| **S**poofing | Forged session; stolen embed token; demo-user impersonation | §3, §8 |
| **T**ampering | Editing responses in flight; post-hoc result tampering; profile edits after publish | §5, §6, audit chain |
| **R**epudiation | "I never submitted" / "my answers were changed" | §9 audit + hash chain |
| **I**nformation disclosure | Answer-key leakage via API/iframe; cross-user attempt reads; admin stats exposure | §4, §7, §8 |
| **D**enial of service | Autosave/heartbeat floods; catalogue scraping | §7 rate limits |
| **E**levation of privilege | Unauthenticated admin API (current live state); role forgery | §3, §4 |

## 3. Identity architecture

```mermaid
flowchart TB
    subgraph Sources["Identity sources"]
        SESSION["First-party session<br/>(NextAuth JWT cookie)"]
        TOKEN["Embed token<br/>(short-lived JWT, host-scoped)"]
        DEMO["Demo provider<br/>(flag-gated, read-only)"]
    end
    RESOLVER["IdentityResolver.getCbtIdentity()"]
    RULES{"Request class"}
    READ["Public read<br/>(catalogue, availability)"]
    MUTATE["Attempt mutation<br/>(start/save/submit/abandon)"]
    ADMIN["Admin surface<br/>(profiles, banks, review)"]
    SESSION --> RESOLVER
    TOKEN --> RESOLVER
    DEMO --> RESOLVER
    RESOLVER --> RULES
    RULES -->|read| READ
    RULES -->|owner check| MUTATE
    RULES -->|role check| ADMIN
```

- **First-party:** NextAuth v4 JWT sessions (existing `src/lib/auth/index.ts`). Roles ride the JWT (`token.role` — existing callback) so guards need no extra DB read. Credentials are bcrypt-hashed (cost 12, existing).
- **Hard requirement (fixes audit finding):** `AUTH_SECRET` set in every deployed environment; NextAuth must fail fast at boot with a clear error rather than 500-per-request (the current live failure mode).
- **Demo provider policy change:** unauthenticated visitors keep read access to catalogues and study content, but **cannot create or mutate attempts**. This is the single largest behavioural security fix; the SPA already supports sign-in.
- **Embed identities:** `userId = "ext:{hostId}:{externalUserId}"` — namespaced so embedded candidates can never collide with first-party accounts.
- **Registration:** existing `/api/auth/register` stays, plus zod validation hardening on the route (email format, password length ≥ 10) at implementation time.

## 4. Authorization (RBAC)

Roles (values on `User.role`, JWT claim): `student` (default) · `exam_admin` (exam console) · `admin` (full platform admin, superset of exam_admin).

| Surface | student | exam_admin | admin | unauthenticated |
|---|---|---|---|---|
| `GET /api/exams`, `/api/exams/{code}` | ✅ | ✅ | ✅ | ✅ (read-only) |
| Attempt mutations (E3, E5–E7, E9, E10) | ✅ own | ✅ own | ✅ own | ❌ 401 |
| `/api/exams/admin/**` (A1–A6) | ❌ 403 | ✅ | ✅ | ❌ 401 |
| `/api/admin/questions*`, `/api/admin/reports`, `/api/admin/stats` | ❌ 403 (fixes live exposure) | review queue ✅ / rest per role | ✅ | ❌ 401 |
| Admin view (client) | hidden + guarded entry | ✅ | ✅ | ❌ redirect to sign-in |

Enforcement: `src/middleware.ts` matcher on `/api/admin/:path*` and `/api/exams/admin/:path*` + a `requireRole()` helper used inside every admin handler (defence in depth: middleware can be bypassed only by another server-side caller, and handlers still check). Client-side hiding is cosmetic, never the control.

## 5. Exam integrity controls

1. **Answer-key isolation (existing invariant, kept):** the delivered payload is `CbtSanitizedPaper` — no `correctOptionId(s)`, no `numericAnswer`, no `explanation`; asserted by `verify-cbt-flow.ts` in CI.
2. **Server-authoritative timing (existing):** remaining time derives from `expiresAt`; every read/mutation finalizes expired attempts; client timers are display only.
3. **Frozen snapshots (existing):** content edits after attempt creation cannot alter a live or historical attempt.
4. **Idempotent submission (existing):** replays return the stored result; guarded `updateMany` prevents double-finalize races.
5. **Ownership scoping (existing):** `findFirst({ id, userId })` → cross-user access returns 404 (no existence leak).
6. **Single active attempt (existing):** resume-or-create per `(userId, profileCode)`.
7. **Response tamper evidence (new):** `responsesHash` — an HMAC-SHA-256 chain over the canonical response JSON, keyed by a server secret, recomputed on each save and verified before submit; mismatch → `EXAM_INTEGRITY` 409 + audit event. Detects direct DB edits and replayed stale writes.
8. **Section-lock enforcement (new):** `saveAttempt` rejects writes into sections locked by `SectionTiming.lockAfterExpiry` (409).
9. **Integrity telemetry (new, audit-only):** `integrityJson` counters (tab blur/focus count, heartbeat discontinuities, multiple-tab detection via heartbeat versioning). Stored on the attempt; surfaced to admins; **never auto-punitive** — institution reviews evidence.
10. **No client-side scoring:** the runner never computes or caches scores.

## 6. Anti-cheat posture (honest scope)

In scope: the controls above plus basic copy/tracking friction in the runner (context-menu disabled during attempts, optional paste-block on NAT inputs, `beforeunload` guard — the legacy runner already demonstrates this pattern).
Out of scope (documented, not implemented): full-screen lockdown, webcam/screen proctoring, lockdown browsers. The architecture leaves room: integrity events (§5.9) are the data substrate any future proctoring decision would consume.

## 7. Rate limiting and abuse prevention

| Endpoint group | Limit (default) | Notes |
|---|---|---|
| `/api/auth/*` | 10/min/IP | brute-force friction; bcrypt cost does the rest |
| `POST /api/exams/attempts` | 10/min/user | resume makes retries unnecessary |
| `PUT /api/exams/attempts/*` | 120/min/user | autosave debounced client-side (≈1–2/s worst case) |
| `POST .../heartbeat` | 4/min/user | runner sends 1 per 30 s |
| `POST .../submit` | 10/min/user | idempotent |
| `GET /api/exams` catalogue | 60/min/IP | scraping friction |
| `/api/v1/cbt/**` | per-host quotas | token-scoped, host-level budget |

Implementation: in-memory sliding window keyed `ip|route` (and `userId` where authenticated) — sufficient for a single Vercel region at target scale; swap-in backend (Upstash/Redis) is an interface change only if the deployment splits (11 §6). `RATE_LIMIT_PER_MINUTE` finally becomes real, as documented in `.env.example`.

## 8. Embedding security (iframe / integration package)

**Trust model:** an embedding host is a semi-trusted presentation surface — it may *start* attempts for its users but may never see answer keys or alter scoring.

1. **Host registration:** each host has `clientId`, a server-held secret, an origin allowlist, and token scopes (`profileCodes`, `includeResults`). Stored server-side, rotated, audited.
2. **Short-lived tokens:** the host backend exchanges credentials → 15-min embed JWT (08 §6 B4) bound to `externalUserId` + `profileCode` scope. No long-lived secret ever enters a browser.
3. **iframe delivery:** `X-Frame-Options: ALLOW-FROM` is legacy — use `Content-Security-Policy: frame-ancestors https://host1 https://host2` emitted per registered origin on `/embed/exam`. All other routes send `frame-ancestors 'none'` (clickjacking).
4. **postMessage hygiene:** iframe accepts messages only from allowlisted origins; every message carries the init `nonce`; parent validates `event.origin` equals the registered CBT origin; result disclosure to the parent requires `scope.includeResults`.
5. **Cookie scoping:** first-party session cookie is `HttpOnly; Secure; SameSite=Lax` (existing NextAuth) — never readable by the embedding page; embed users are token-authenticated, so no cookie crosses origins at all.
6. **No CORS wildcard:** `/api/v1/cbt/**` returns `Access-Control-Allow-Origin` only for registered host origins.

## 9. Audit trail and non-repudiation

- `ExamAuditEvent` (07 §5) records every security-relevant action: profile publish/retire, bank assignment, question publish/reject, attempt abandon, embed-token issuance, integrity failures.
- Payload diffs contain **keys and metadata only** — never answer keys, responses, or credentials.
- `ipHash = HMAC(ip, serverSecret)` — useful for abuse correlation without storing raw IPs (retention: 90 days).
- Candidate-facing non-repudiation: `responsesHash` chain + `lastSavedAt`/`lastHeartbeatAt` + frozen `paperJson` make every result explainable from stored data alone.

## 10. Data protection

| Concern | Control |
|---|---|
| Transport | HTTPS everywhere (Vercel/Docker TLS termination); HSTS on the domain |
| At rest | Database volume encryption (Neon/RDS default; VPS: LUKS documented in deployment runbook) |
| PII minimization | Attempts store display name + generated roll only; emails only in `User`; audit payloads key-only |
| Answer-key at rest | `paperJson` lives in the attempts table — DB credentials are the boundary (documented); no export endpoints expose keys, even to admins (dry-run A6 returns counts, not keys) |
| Deletion | User deletion removes `ExamAttempt` rows (they are user-scoped); banks/profiles are institutional data and persist; audit events anonymize `actorId` on user deletion |
| Backups | Encrypted `pg_dump` (11 §9); restore drills quarterly (roadmap 5.4) |
| Secrets | Vercel encrypted env / Docker secrets; no secrets in the repo (verified — audit §"Security & Configuration Gate"); `DEMO_ADMIN_*` removed from production |

## 11. OWASP alignment (selected)

| OWASP Top-10 (2021) | Control in this design |
|---|---|
| A01 Broken access control | §3–§4 RBAC, ownership scoping, 404-not-403 |
| A02 Cryptographic failures | bcrypt(12), HMAC chains, TLS, secret management |
| A03 Injection | Prisma parameterized queries everywhere; zod-validated inputs on all new routes; JSON bodies only |
| A04 Insecure design | Threat model (§2), invariants (06 §4), idempotency |
| A05 Security misconfiguration | Boot-time auth config fail-fast; CSP/frame-ancestors; sitemap/env fixes (Phase 0) |
| A07 Auth failures | Rate-limited auth, JWT expiry, token scopes |
| A08 Integrity failures | Profile checksums, responsesHash, immutable published profiles |
| A09 Logging failures | ExamAuditEvent + structured server logs with correlation ids |
| A10 SSRF | No user-supplied URLs fetched server-side; storage adapter endpoints are admin-configured only |

## 12. Security testing plan (gates in CI/CD)

1. **Automated (every PR, roadmap 1.7):** `verify-cbt-flow.ts` (key-leak + cross-user + expiry assertions), unit tests, plus new contract tests asserting 401/403 on guarded routes and rate-limit behaviour.
2. **Periodic manual / scripted:** unauthenticated admin probe (the exact audit probe that today returns 200 must return 401/403); CSP header verification; embed-token expiry and scope-escalation attempts; replayed submit with stale hash.
3. **Pre-release checklist per phase:** secrets diff clean, dependency audit (`bun audit`), migration review (additive-only rule).

## 13. Residual risks (accepted, documented)

- In-memory rate limiter is per-instance — a multi-region split weakens it (revisit with shared store, 11 §6).
- Integrity telemetry is heuristic, not proctoring (§6 scope statement).
- Embed hosts learn result totals if scoped — the trust model accepts this; keys and explanations never leave the server pre-submission.
- The legacy mock system keeps its known weaknesses (client-side timing, demo-user) by compatibility decision; it is isolated from the CBT trust boundary and clearly labelled in the UI.
