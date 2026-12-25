# STANDALONE-DEPLOYMENT — Running the CBT system independently

How to operate the CS Prep CBT engine **decoupled from the full CS Prep
learning platform**: embedded in another website, driven over the
versioned integration API, or hosted as its own application.

The portable package was specified and delivered in Prompt 18
(`docs/cbt/30-portable-package.md`); this guide is the operator-facing
runbook. Architecture boundaries live in that report — here we cover
what you actually type.

---

## 1. What "standalone" means here

The CBT engine (catalogue, session lifecycle, marking, results,
history, admin governance) is a self-contained subsystem of the
repository with three clean integration seams:

| Seam | What it is | You use it when |
| --- | --- | --- |
| **Embed** — `/embed/cbt` | A full examination workspace (candidate UI) served by this app, designed to be iframed by a foreign site | Your site has its own users but no exam UI |
| **API** — `/api/cbt/v1` | Versioned JSON namespace for discovery, sessions, results, history and bank administration | You have your own frontend/backend and only need the engine |
| **SDK** — `packages/cbt-sdk` | Typed client for the v1 namespace | You are building a custom frontend against the API |

Sample integration application: `examples/cbt-host` — a foreign host
that mints identities, embeds the workspace and drives the API end to
end.

## 2. Deploy the engine

The engine ships inside the Next.js application, so standalone operation
starts by deploying this repository:

```bash
npm install                # or: bun install
npm run build              # prisma generate + next build + standalone copy
```

The build produces `.next/standalone/` — a self-contained server:

```bash
DATABASE_URL="postgresql://…" \
AUTH_SECRET="$(openssl rand -base64 32)" \
CBT_INTEGRITY_SECRET="$(openssl rand -base64 32)" \
  node .next/standalone/server.js
```

Requirements are the same as production deployment minus the learning
content: a PostgreSQL database with migrations applied
(`npx prisma migrate deploy`) and the CBT environment variables from
`PRODUCTION-DEPLOYMENT.md` §4. None of the learning-material surfaces
(notes, books, articles, PYQs) are needed by the CBT routes — point your
DNS or gateway at the engine and ignore the rest.

For container deployment, a minimal Dockerfile is three stages: install
→ `npm run build` → copy `.next/standalone` and run `server.js`.

## 3. Choose an identity adapter

`/api/cbt/v1` accepts two identity kinds (both resolve to the same
internal `CbtIdentity` the in-app flow uses):

1. **CS Prep session** — a candidate signed in through the app's own
   auth (NextAuth credentials). Zero extra configuration.
2. **Signed identity assertion** — a JWT-style bearer token minted by
   YOUR backend, verified by this engine. Configure issuers:

   ```bash
   CBT_IDENTITY_SECRETS='{"my-website":"a-long-random-server-secret"}'
   ```

   `my-website` is the issuer id embedded in the assertion; the secret
   (≥16 chars) is the HMAC key. The browser never sees it — your
   backend mints the assertion server-side and hands it to the
   frontend. Mode C/D in `30-portable-package.md` §3 walks through the
   claim set (subject id, name, roles).

The demo minting endpoint `/api/cbt/v1/auth/demo-assertion` exists ONLY
for the sample host and returns **404 in production** unless
`CBT_DEMO_ASSERTIONS=1` is set. Leave it off.

## 4. Lock the perimeter

```bash
# Cross-origin hosts allowed to CALL /api/cbt/v1 (comma-separated)
CBT_V1_ALLOWED_ORIGINS='https://academy.example.com'

# Hosts allowed to IFRAME /embed/cbt (also widens CSP frame-ancestors)
CBT_EMBED_ALLOWED_ORIGINS='https://academy.example.com'
```

Unset = same-origin only. Rate limits (`RATE_LIMIT_ENABLED`,
`RATE_LIMIT_OVERRIDES`, body caps via `BODY_SIZE_OVERRIDES`) apply to
the v1 namespace with their own presets (`v1.write`, `v1.default`).

## 5. Verify the standalone deployment

Automated gate (spawns the real standalone build against the harness
DB, so it needs a prior `npm run build`):

```bash
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/netprep_test" \
  bun scripts/verify-cbt-portable-api.ts
```

Manual smoke, in order:

1. `GET /api/health` → `"status": "ok"`.
2. `GET /api/cbt/v1/exams` → the public catalogue (anonymous callers
   get the demo identity by design).
3. `GET /api/cbt/v1/exams` with `Authorization: Bearer <assertion>` →
   the same catalogue bound to your identity; an invalid bearer must
   401 (assertions never degrade silently).
4. Start a session for an examination, answer, submit, read the result
   and history through `/api/cbt/v1/sessions` / `/results` / `/history`.
5. Embed: open `/embed/cbt` inside an allowed origin and walk one full
   examination in the iframe.

Endpoint-by-endpoint contracts: `API-REFERENCE.md`; deep semantics:
`docs/cbt/30-portable-package.md`.

## 6. What standalone does NOT include

Honest boundaries (mirroring `30-portable-package.md` §9):

- The question banks and exam profiles ship in this repository; a
  foreign host cannot supply content at runtime — content is governed
  by the bank pipeline (`QUESTION-BANK-GUIDE.md`).
- Managed/scheduled examinations (registration windows, attempt limits,
  release policies) are operated from this app's admin surface; the v1
  namespace serves candidates, not exam-day administration.
- The standalone engine keeps its own audit trail and integrity chains;
  your host is responsible for its own user management and, if desired,
  mapping its users to assertion subjects.
