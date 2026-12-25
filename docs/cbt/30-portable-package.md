# 30 — Portable CBT Package and Integration API (Prompt 18)

**Status:** Complete · **Verified:** 2026-12-15 · **Scope:** versioned API, identity adapters, embedding, SDK, deployment assets

Prompt 18 (from `CBT NET & GATE.pdf`, pp. 47–50) required converting the
Unified CBT System into an independently deployable, reusable module: a
versioned REST namespace covering discovery through results and
question-bank administration, authentication adapters (CS Prep,
standalone, trusted external issuers — never raw browser-supplied user
ids), an embedding surface (React package, iframe, responsive container,
secure session handoff, theme + allowed-origin configuration, host
communication events), and portability assets (environment configuration,
migrations, Dockerfile, Compose, API documentation, a sample integration
application, backup/restore and deployment instructions). Completion
criteria: the same examination running inside CS Prep and in an isolated
test host, with independent authentication configuration and the same
scoring results.

---

## 1. Architecture boundaries

The engine was already layered as Prompt 18 demands (Prompts 4–16); this
prompt adds the portability surface rather than re-laying foundations:

| Prompt 18 boundary | Where it lives | Framework coupling |
| --- | --- | --- |
| CBT Core | `src/lib/cbt/` (attempt lifecycle, integrity, status, navigation policy) | none (pure TS + Prisma) |
| Examination Profiles | `src/lib/exam/profiles/` + frozen registry | none |
| Question Bank | `src/lib/qbank/` (audited repo, verification, workflow) | none |
| Session Engine | `src/lib/cbt/attempt.ts` (server-authoritative) | none |
| Evaluation Engine | `src/lib/exam/scoring.ts` + strategy registry (Prompt 8) | none |
| Results & Analytics | `result` builder, `dashboard.ts`, `result-analytics.ts` (Prompts 15–16) | none |
| Authentication Adapter | `src/lib/cbt/v1/identity.ts` + `src/lib/cbt/candidate.ts` | NextAuth only at the edge (in-app mode) |
| Database Adapter | Prisma (`prisma/schema.prisma`, migrations under `prisma/migrations/`) | Prisma only |
| UI Package | `src/app/embed/cbt/page.tsx` + `src/components/cbt/calculator.tsx` + in-app runner views | React; **no** dependency on CS Prep site routes or store |
| Integration SDK | `packages/cbt-sdk` (vanilla + React + issuer helper) | framework-free ES modules |

The core domain modules import neither React nor Next.js; the only
framework touchpoints are the route handlers themselves (all thin).

## 2. The versioned namespace — `/api/cbt/v1`

| Endpoint | Purpose | Auth |
| --- | --- | --- |
| `GET /api/cbt/v1/exams` | Examination discovery + listing (catalogue: entries, upcoming, managed exams) | any |
| `GET /api/cbt/v1/exams/{examId}` | Examination details (pattern, marking, instructions, availability, active attempt) | any |
| `GET /api/cbt/v1/exams/{examId}/eligibility` | Candidate eligibility (startable, requirement shortfalls, resumable session) | any |
| `POST /api/cbt/v1/sessions` | Session creation `{ examCode }` → `{ session, paper, resumed }` | any |
| `GET /api/cbt/v1/sessions/{sessionId}` | Session retrieval (state, server time, counts, responses) | owner |
| `GET /api/cbt/v1/sessions/{sessionId}/questions` | Question delivery (sanitized paper, answer keys stripped) | owner |
| `POST /api/cbt/v1/sessions/{sessionId}/responses` | Answer persistence (navigation-policy + concurrency enforced server-side) | owner |
| `POST /api/cbt/v1/sessions/{sessionId}/flags` | Question flagging (mark / unmark for review) | owner |
| `POST /api/cbt/v1/sessions/{sessionId}/submit` | Session submission + standard evaluation | owner |
| `GET /api/cbt/v1/results/{resultId}` | Result retrieval (resultId = session id; release-gated) | owner |
| `GET /api/cbt/v1/history?limit=&offset=` | Paginated examination history | owner |
| `GET /api/cbt/v1/admin/questions` | Question list with filters (answer keys stripped without `qbank.answerKeys`) | staff |
| `POST /api/cbt/v1/admin/questions` | Create a draft through the audited repo | `qbank.author` |
| `PATCH /api/cbt/v1/admin/questions/{id}` | Update a question (revisioned) | `qbank.author` |
| `POST /api/cbt/v1/admin/questions/{id}` | Workflow action (submit-review / approve / reject / reset / archive / restore) | `qbank.review` |
| `GET /api/cbt/v1/embed` | Embedding configuration (allowed origins + event names) | public |
| `POST /api/cbt/v1/auth/demo-assertion` | **Demo-only** assertion minting for the sample host (`CBT_DEMO_ASSERTIONS=1`) | flag |

Every route funnels through `src/lib/cbt/v1/http.ts`: zod-validated bodies
(400 `INVALID_REQUEST` with issue details), `CbtAttemptError` /
`QbankAdminError` / `QuestionRepoError` mapped to coded JSON, an
`X-Cbt-Api-Version: cbt-v1` header, and CORS restricted to
`CBT_V1_ALLOWED_ORIGINS` with preflight handled per-route.

Session lifecycle routes delegate to the *very same* services the in-app
flow uses (`startAttempt`, `saveAttempt`, `submitAttempt`,
`getAttemptResult`, `getExaminationHistory`) — the v1 surface is a facade,
not a second implementation.

## 3. Authentication adapters

Resolution order in `resolveV1Identity` (`src/lib/cbt/v1/http.ts`):

1. **Signed identity assertions** (standalone hosts, external IdPs):
   `Authorization: Bearer <assertion>` where the assertion is
   `base64url(payload).base64url(HMAC-SHA256(payload))` with envelope
   `v: 'cbt-identity-v1'`, issuer, subject, candidate name, optional staff
   roles, `iat`/`exp`. Secrets live server-side in
   `CBT_IDENTITY_SECRETS` (`{"issuer": "secret"}`, ≥16 chars). Verification
   rejects bad signatures (constant-time compare), unconfigured issuers,
   expired tokens, foreign envelopes and future issue times. Trusted
   external identity providers integrate by minting assertions from their
   own backend after validating their own OIDC flow — the CBT accepts
   only the signed result, never a browser-supplied user id.
2. **The CS Prep session** (mode A): the existing NextAuth cookie and
   `getCbtIdentity()`.

A present-but-invalid assertion never falls back to a weaker identity —
it is always 401. Staff calls resolve through `requireV1Admin`: an
assertion carrying `roles: ['admin'|'reviewer']` maps onto the same
role/permission matrix the in-app admin routes enforce, or a CS Prep
staff session resolves identically.

`POST /api/cbt/v1/auth/demo-assertion` exists solely so the sample host
can demonstrate isolated authentication without its own backend; it is
hard-gated behind `CBT_DEMO_ASSERTIONS=1` and returns 404 when off. It
generates the subject id server-side.

## 4. Embedding

- **UI package** — `/embed/cbt` (`src/app/embed/cbt/page.tsx`): a compact,
  responsive examination container speaking strictly to the v1 namespace
  with the handed-off assertion. Server-controlled countdown, question
  palette with the five response states, navigation controls (policy
  honouring backward/section switching), answer saving with connection
  status, clear response, mark for review, MCQ/MSQ/NAT rendering, the
  virtual calculator where the paper provides one, examination summary
  with unanswered/marked counts, submission confirmation and automatic
  finalization at expiry. It imports no CS Prep route, store or internal
  API client.
- **Secure session handoff** — the host embeds
  `/embed/cbt?session=…&token=…&origin=…&theme=…`; the container verifies
  the assertion server-side on every call and only posts events to the
  configured host origin.
- **Allowed-origin configuration** — `CBT_EMBED_ALLOWED_ORIGINS` +
  `GET /api/cbt/v1/embed`; an unlisted parent receives no events.
- **Theme/branding** — `theme=light|dark|contrast`.
- **Communication events** — `cbt:ready`, `cbt:started`, `cbt:saved`,
  `cbt:submitted`, `cbt:result`, `cbt:error`, `cbt:exit` with
  `{ source: 'cbt-embed', type, … }` payloads.
- **React integration package** — `packages/cbt-sdk/src/react.js`
  (`useCbtSession`, `CbtExamEmbed`); **vanilla embed** —
  `embedCbt(container, options)` in `client.js`.

## 5. Integration SDK — `packages/cbt-sdk`

| Entry | Contents |
| --- | --- |
| `.` | `CbtClient` (full v1 surface), `embedCbt`, `CBT_EVENTS` |
| `./react` | `useCbtSession`, `CbtExamEmbed` |
| `./issuer` | `mintIdentityAssertion` — backend-only assertion minting |

Framework-free ES modules with a `@netprep/cbt-sdk` package manifest and a
README carrying the full API table and authentication guide.

## 6. Sample integration application — `examples/cbt-host`

A zero-dependency static host ("Acme Academy") demonstrating modes C/D:
sign-in with an independent identity (demo assertion), examination
discovery through the v1 namespace, session creation, iframe embedding
with theme switching, and a live postMessage event console. Serve it with
any static file server next to a running CBT deployment
(`CBT_DEMO_ASSERTIONS=1`, origins configured):
`python3 -m http.server 8080 --directory examples/cbt-host`.

## 7. Portability assets

| Asset | Location |
| --- | --- |
| Independent environment configuration | `CBT_IDENTITY_SECRETS`, `CBT_DEMO_ASSERTIONS`, `CBT_DEMO_ASSERTION_ISSUER`, `CBT_V1_ALLOWED_ORIGINS`, `CBT_EMBED_ALLOWED_ORIGINS` (documented in `.env.example`; compose passes them through) |
| Database migrations | `prisma/migrations/` — `docker compose run --rm migrate` (new `migrate` service) |
| Dockerfile | unchanged multi-stage standalone build (pre-existing, preserved) |
| Docker Compose | `docker-compose.yml` — app + PostgreSQL + one-shot `migrate` profile, CBT env passthrough |
| API documentation | this report + `packages/cbt-sdk/README.md` |
| Sample integration application | `examples/cbt-host/` |
| Example environment file | `.env.example` (CBT section appended) |
| Backup & restore | `pg_dump -Fc "$DATABASE_URL" > netprep-$(date +%F).dump`; restore: `pg_restore --clean --if-exists -d "$DATABASE_URL" netprep-<date>.dump`. SQLite mode: stop the app, copy `data/custom.db`. Scheduled backups: cron the dump to off-site storage and test a restore quarterly. |
| Deployment instructions | Docker: `docker compose up -d --build` then `docker compose run --rm migrate`; Vercel: existing pipeline (push to main), env vars in the dashboard; bare Node: `npm run build && npm start` behind TLS, `DATABASE_URL` pointing at managed PostgreSQL, run `npx prisma migrate deploy` on release. |

## 8. Verification

```
bun test tests/unit/cbt-portable-api.test.ts      # 16/16 (assertions, gates, schemas, CORS)
bun test tests/unit/                              # 436 pass / 0 fail (with DB)
bun scripts/verify-cbt-portable-api.ts             # 37/37 end-to-end
bun scripts/verify-cbt-flow.ts                    # 82 passed (regression)
bun scripts/verify-cbt-simulator.ts               # 83/83 (regression)
bun scripts/verify-cbt-dashboard.ts                # 79/79 (regression)
npx tsc --noEmit                                   # src/ clean
npx eslint <new files>                             # clean
bun run build                                      # compiled; 15 v1 routes + /embed/cbt present
```

`verify-cbt-portable-api.ts` pins the completion criteria directly:
**(A)** assertion mint/verify plus six rejection classes, and proof that
session creation carries no user id; **(B)** GATE-CS-2027 started twice —
once as the CS Prep identity (`startAttempt`), once as the assertion
identity through the v1 facades (`createSession`) — with the same
answering policy; **(C)** scoring parity: both papers freeze the identical
section structure, marks and navigation policy, both results are produced
under the same strategy stamp, and each satisfies the same evaluator
invariant (per-question rollup = official total; top-level sections roll
up to the same total); **(D)** isolation — neither identity can read the
other's session, result or history, and the zod contracts reject malformed
bodies.

## 9. Not claimed

- No OAuth/OIDC *code-flow* implementation inside the CBT: trusted external
  providers integrate by minting assertions from their own backend after
  their own OIDC validation (the adapter boundary the prompt's "properly
  validated OAuth/OIDC integration" describes). The signed-assertion
  format is the validated trust transfer.
- The demo assertion endpoint is a development affordance for the sample
  host; production deployments keep `CBT_DEMO_ASSERTIONS` off and mint
  from issuer backends.
- The embed container implements the examination workspace (palette,
  timer, save/clear/MFR, summary, calculator, submission) but not the full
  in-app runner's display settings, multi-tab guard or language toggle —
  hosts needing those embed the authenticated CS Prep app itself.
- No standalone single-binary distribution: "independently deployable"
  is delivered as the standalone Next.js Docker image + the v1 namespace,
  which is how the codebase's deployment story works everywhere else.
