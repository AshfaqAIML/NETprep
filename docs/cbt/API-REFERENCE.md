# API-REFERENCE — Unified CBT system

Endpoint reference for the CBT surface. Three groups:

1. `/api/cbt/v1` — the versioned, portable integration namespace
   (Prompt 18). Stability contract: additive changes only within `v1`.
2. `/api/exams` — the in-app candidate surface (session-cookie
   authenticated, same engine underneath).
3. `/api/admin/cbt` — staff governance surface (role-gated,
   audited).

Deep contracts, schemas and error semantics for group 1:
`docs/cbt/30-portable-package.md` and `docs/cbt/08-api-contracts.md`.

---

## 0. Conventions

- JSON bodies and responses. Errors carry
  `{ error: { code, message, ...context } }` (v1 namespace: documented
  per-endpoint in 30-portable-package.md).
- Identity: a CS Prep session cookie **or** an integration assertion
  (`Authorization: Bearer <assertion>` on the v1 namespace). Assertion
  failures are always errors — a bad token never degrades silently.
- Anonymous access gets the `demo-user` identity: catalogue discovery is
  public; starting, saving, submitting and results require a real
  candidate identity.
- Rate limits (in-memory, per-IP): presets per surface — `auth.login`,
  `cbt.attempt.start`, `cbt.attempt.save`, `cbt.heartbeat`,
  `cbt.submit`, `cbt.report`, `admin.write`, `v1.write` — tunable via
  `RATE_LIMIT_OVERRIDES`; body-size caps via `BODY_SIZE_OVERRIDES`.
- All examination writes are server-authoritative: the client sends
  responses and position; the server owns timing, sequence numbers,
  integrity chains and scoring.

## 1. `/api/cbt/v1` — portable integration namespace

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/cbt/v1/exams` | GET, OPTIONS | Examination discovery: published profiles with availability, upcoming and managed entries. Same catalogue the app renders. |
| `/api/cbt/v1/exams/[examId]` | GET | One profile: sections, marking, navigation and display configuration, instructions. |
| `/api/cbt/v1/exams/[examId]/eligibility` | GET | Can this identity start the exam now (bank coverage, registration, attempt limits)? |
| `/api/cbt/v1/sessions` | POST | Start (or resume) an attempt for the resolved identity. Returns the attempt state + sanitized paper. |
| `/api/cbt/v1/sessions/[sessionId]` | GET | Attempt payload: paper, saved responses, counts, server-derived remaining time. |
| `/api/cbt/v1/sessions/[sessionId]/questions` | GET | Question-level view for a session (palette, visited/marked state). |
| `/api/cbt/v1/sessions/[sessionId]/responses` | PATCH | Autosave: one response (MCQ/MSQ/NAT), position, review flags, per-question time; sequence-guarded with server ack. |
| `/api/cbt/v1/sessions/[sessionId]/submit` | POST | Submit (manual or timer-expired), merges final client state, scores, persists the frozen result. |
| `/api/cbt/v1/sessions/[sessionId]/flags` | POST | Multi-tab/session guard primitives (BroadcastChannel-backed). |
| `/api/cbt/v1/results/[resultId]` | GET | Result document: totals, per-question review with keys/explanations (release-gated for managed exams). |
| `/api/cbt/v1/history` | GET | Attempt history for the identity (paginated; same snapshot-only semantics as the dashboard). |
| `/api/cbt/v1/admin/questions` | GET | Bank administration listing (staff identity/roles). |
| `/api/cbt/v1/admin/questions/[questionId]` | GET | One governed bank row with provenance and verification state. |
| `/api/cbt/v1/embed` | GET | Embed workspace session bootstrap (paired with the `/embed/cbt` page). |
| `/api/cbt/v1/auth/demo-assertion` | POST | Demo minting for `examples/cbt-host` — 404 unless `CBT_DEMO_ASSERTIONS=1`. Off in production. |

Cross-origin and framing are governed by
`CBT_V1_ALLOWED_ORIGINS` / `CBT_EMBED_ALLOWED_ORIGINS` (see
`STANDALONE-DEPLOYMENT.md` §4).

## 2. `/api/exams` — candidate surface (session cookie)

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/exams` | GET | Catalogue (all tracks: curated mocks, official-pattern papers, unit practice, upcoming). |
| `/api/exams/[code]` | GET | Profile detail for `code` (e.g. `GATE-CS-2027`). |
| `/api/exams/[code]/register` | POST | Candidate self-registration for a scheduled managed exam. |
| `/api/exams/attempts` | POST | Start/resume an attempt (`{ profileCode }`). |
| `/api/exams/attempts/[id]` | GET, PATCH | Attempt payload / autosave one response + position. |
| `/api/exams/attempts/[id]/heartbeat` | POST | Liveness + authoritative remaining-time refresh. |
| `/api/exams/attempts/[id]/submit` | POST | Submit with client-state merge; idempotent. |
| `/api/exams/attempts/[id]/result` | GET | Result document (release-gated). |
| `/api/exams/attempts/[id]/analysis` | GET | Advanced per-attempt analytics (Prompt 16). |
| `/api/exams/attempts/[id]/report` | POST | File a defect report on a question from the result screen. |
| `/api/exams/dashboard` | GET | Candidate dashboard: summary, available/resumable/upcoming, history, trends, subject/topic/type performance, time management, revision recommendations (Prompt 15). |
| `/api/exams/history` | GET | Paginated history feed behind the dashboard. |
| `/api/exams/history/[id]` | GET | One history attempt (snapshot-based). |
| `/api/exams/simulator` | GET | Simulator catalogue/profile gate data (Prompt 17). |

Every attempt-scoped endpoint enforces ownership: another candidate's id
is an error, never data.

## 3. `/api/admin/cbt` — governance surface (staff)

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/admin/cbt/dashboard` | GET | Control-centre metrics (Prompt 21). |
| `/api/admin/cbt/attempts` | GET | Attempt register: filters, search, pagination, integrity status. |
| `/api/admin/cbt/attempts/[id]` | GET | Incident detail: joins audit events, responses, defect reports. |
| `/api/admin/cbt/attempts/[id]/flag` | POST | Flag/unflag a result — audited, mutates nothing in the stored result. |
| `/api/admin/cbt/attempts/[id]/recalculate` | POST | Audited recalculation; refuses tampered integrity chains. |
| `/api/admin/cbt/defect-reports/[id]/flag-attempts` | POST | Bulk-flag every attempt that delivered a defective question (bounded scan). |
| `/api/admin/cbt/questions/[id]/disable` | POST | Archive a defective question for future papers; historical snapshots untouched. |
| `/api/admin/cbt/audit` | GET | Append-only audit feed. |
| `/api/admin/cbt/exports` | GET | CSV exports (attempts, results) with the documented shape. |
| `/api/admin/cbt/system` | GET | Effective configuration + job-queue depth. |

Authorization: staff roles only; candidates and anonymous callers are
rejected (verified by the Prompt 21 and 24 suites). Every mutation
writes an audit event with actor identity and HMAC-digested IP.

## 4. Operational endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Provider-neutral health document (database/storage/email/AI checks) — see `PRODUCTION-DEPLOYMENT.md` §7. |
| `GET|POST /api/cron/cbt-sweep` | Expiry sweeper (cron-registered daily in `vercel.json`); idempotent finalization of expired attempts. |
| `GET /api/cbt/ops/metrics` | Per-route latency/counts for the CBT surface (staff). |
