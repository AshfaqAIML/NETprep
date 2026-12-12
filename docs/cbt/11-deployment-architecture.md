# 11 — Deployment Architecture for the Unified CBT System

**Scope:** How the CBT runs inside the existing NETPrep application, how it runs as a separately deployed service, how both modes integrate (REST, iframe/embedding), and the CI/CD, observability and rollback story. Decision framework for "modular monolith first" (ADR in 06 §8).

---

## 1. Deployment modes overview

| Mode | What it is | When to use | Status |
|---|---|---|---|
| **M1 — Integrated** | The CBT modules run inside the existing Next.js app on Vercel (or Docker/VPS). One database, one identity, one domain. | Default. Current and near-term scale. | Primary design target |
| **M2 — Standalone service** | The same codebase deployed as a second instance, feature-flagged exam-only (`NEXT_PUBLIC_CBT_STANDALONE=true`), pointing at the same or an independent PostgreSQL. | Extraction triggers met (§6); exam windows with independent scaling; isolated institutional tenancy. | Designed-for, not needed now |
| **M3 — Embedded** | External hosts embed the runner via iframe (`/embed/exam?token=…`) or integrate via `/api/v1/cbt/**` + `@netprep/cbt-embed`. | Partner LMS/institutional portals using NETPrep CBT without hosting the UI. | Additive capability |

```mermaid
flowchart TB
    subgraph VERCEL["Mode M1 — Integrated (default)"]
        WEB["Vercel project<br/>netprep-sandy.vercel.app"]
        WEBAPP["Next.js app<br/>study content + CBT views + admin"]
        SHDB[("PostgreSQL (Neon/Supabase)<br/>banks · profiles · attempts · users")]
        WEB --> WEBAPP
        WEBAPP --> SHDB
    end
    subgraph STANDALONE["Mode M2 — Standalone (triggered)"]
        EXAMHOST["exam.school.edu (VPS/Docker)"]
        EXAMAPP["Same codebase<br/>NEXT_PUBLIC_CBT_STANDALONE=true<br/>study views disabled"]
        EXAMDB[("PostgreSQL<br/>same SHARED db or INDEPENDENT db")]
        EXAMHOST --> EXAMAPP
        EXAMAPP --> EXAMDB
    end
    subgraph HOST["Mode M3 — Embedding host"]
        LMS["Partner LMS / portal"]
        IFRAME["iframe /embed/exam?token=…<br/>+ @netprep/cbt-embed"]
        LMS --> IFRAME
    end
    IFRAME -.->|"frame-ancestors allowlist"| WEBAPP
    LMS -.->|"B4 token exchange (server-to-server)"| WEBAPP
    EXAMAPP -.->|"optional: shares identity via JWT issuer<br/>or runs independent accounts"| SHDB
```

All three modes run the **same service layer and engine**; they differ only in configuration — that is the practical payoff of the modular-monolith decision.

## 2. Mode M1 — Integrated on Vercel (primary)

### 2.1 Runtime shape

- Next.js 16 App Router, `output: "standalone"` (existing `next.config.ts`) — Vercel uses its own build of the same repo (build script `prisma generate && next build`).
- Serverless functions: API routes execute as functions; CBT routes are short-lived by design (heartbeat 30 s, autosave debounced, submit idempotent) — no function needs a long timeout. The **3-hour attempt duration lives in the database** (`expiresAt`), never in a running process. This is the crucial serverless-friendly property of the existing design and it is preserved.
- Static assets (runner JS, KaTeX fonts, PWA) on the Vercel edge.

### 2.2 Environment configuration (complete catalogue)

| Variable | Value / purpose | Mode |
|---|---|---|
| `DATABASE_URL` | Postgres connection string (pooled — Neon pooler/PgBouncer for serverless) | M1, M2 |
| `DIRECT_URL` | Non-pooled URL for migrations | M1, M2 |
| `AUTH_SECRET` | **Mandatory** — NextAuth JWT signing (fixes live 500) | M1, M2 |
| `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET` | Optional OAuth | M1, M2 |
| `NEXT_PUBLIC_APP_URL` | Canonical URL (fixes sitemap `localhost`) | M1, M2 |
| `NEXT_PUBLIC_CBT_ENABLED` | CBT kill-switch (graceful degradation, provider-adapter philosophy) | M1, M2 |
| `NEXT_PUBLIC_CBT_STANDALONE` | Hides study-content views; exam-only shell | M2 |
| `RATE_LIMIT_PER_MINUTE` | Global default; per-route overrides in code | M1, M2 |
| `EMBED_HOSTS` | JSON: `[{clientId, origin, profileCodes, includeResults, secretRef}]` | M1, M2 |
| `EMBED_TOKEN_SECRET` | Signing key for embed JWTs (rotatable) | M1, M2 |
| `RESPONSES_HMAC_SECRET` | Key for response hash chains | M1, M2 |
| `STORAGE_*`, `EMAIL_*`, `AI_*`, `SEARCH_*` | Existing provider adapters (unchanged) | M1, M2 |

Secrets live in Vercel encrypted env vars (or Docker secrets for VPS); never in the repo (already true).

### 2.3 Database

- Neon/Supabase Postgres with the pooled connection string for runtime; `DIRECT_URL` for `prisma migrate deploy` (both documented in `.env.example`/README already).
- Serverless function count vs connection pool: autosave+heartbeat produce ≤ ~4 requests/min/candidate; a pool of 10–20 connections comfortably serves hundreds of concurrent candidates. Monitor `checks.database.latencyMs` on `/api/health` (already implemented).
- Migration execution: `prisma migrate deploy` runs as a CI/CD step (§7), not at boot — keeps function cold-starts clean.

### 2.4 Caching & performance

- Profile cache: per-request (serverless) — profile set is small (≤ dozens of rows); no CDN caching of `/api/exams/**` (identity-scoped responses).
- Question pool loads per attempt start + availability checks; fine at target scale (pool ≤ ~10⁴ rows). Measured optimization deferred (ADR-10 discipline).
- ISR/static: study content only; runner is dynamic by nature.

## 3. Mode M2 — Standalone service

**Premise:** the same repository, deployed a second time. No code fork. Differences are entirely environmental:

1. `NEXT_PUBLIC_CBT_STANDALONE=true` — the app shell hides study navigation; `/` redirects to the exam catalogue; admin console limited to exam tabs.
2. Identity options:
   a. **Shared identity** — the standalone instance uses the same NextAuth credential store (same `User` tables in the shared DB). Sign-in works identically.
   b. **Independent accounts** — the instance runs against its own database with its own user table (the same schema). Suitable when an institution wants full isolation; profile sync (§3.1) then happens via export/import, not a live join.
3. Data topology options:
   - **Shared DB** (read/write the same banks, profiles, attempts) — operational isolation only.
   - **Independent DB** — the instance owns its banks and attempts; `ExamProfileRecord` rows are exported/seeded from the canonical source (profiles are checksummed, immutable and portable by design — 09 §12).

### 3.1 Profile & bank portability (what makes M2 safe)

- Profiles are self-contained validated JSON with checksums → export/import is a copy with verification.
- Banks are `QuestionBank` + `Question` rows (+ translations) → exportable as a deterministic dump scoped by `bankId`.
- Attempts are frozen snapshots → no cross-instance reconciliation is ever required for scoring integrity; each instance's results are self-explanatory.

## 4. Mode M3 — Embedding (recap; details in 08 §8, 10 §8)

- Iframe origin: `https://<cbt-host>/embed/exam?token=…` with `frame-ancestors` emitted per registered host.
- The `@netprep/cbt-embed` package (published from a workspace folder, e.g. `packages/cbt-embed`) ships: iframe bootstrap, token refresh orchestration (host backend performs B4), postMessage lifecycle API, typed events. The package contains **no scoring logic and no answer keys** — it cannot, because the server never sends them.
- Host onboarding runbook: register client id/secret/origin/scopes → exchange token endpoint → embed — all server-side except the iframe itself.

## 5. Environments

| Environment | Purpose | Data | Deploys |
|---|---|---|---|
| Local | Development | SQLite for study content is tolerated; **Postgres via docker-compose `db` service required for CBT work** (provider constraint, ADR-9) | manual |
| Staging (Vercel preview → persistent staging project) | Integration, migration rehearsal, verify scripts | Restored prod dump (anonymized PII where required) | every merge to `main` |
| Production | Live | Real | tagged releases / `main` promote |

`prisma migrate deploy` gates every staging/production deploy (CI step, §7).

## 6. When separate deployment becomes beneficial (decision framework)

Move from M1 to M2 when **two or more** triggers are observed (from 06 §8):

1. **Load:** sustained >500 concurrent attempt sessions measurably degrading study-content routes (Vercel function concurrency/queueing observed, or DB pool saturation on shared queries).
2. **Isolation requirement:** an institutional tenant demands independent scaling, maintenance windows or compliance boundaries (e.g. exam-day lockdown of the study platform).
3. **Scheduling:** exam windows (fixed-date, high-stakes sessions) needing pre-warmed capacity and change-freeze on the main site.
4. **Proctored mode:** future lockdown/invigilation features requiring a different runtime (persistent websockets) than the serverless main app.

Until then, M2 is a **documented, tested capability** (the same Docker image with `NEXT_PUBLIC_CBT_STANDALONE=true`), rehearsed on staging at least once per quarter (roadmap 5.2) so the extraction is a re-run of a known runbook, not a project.

## 7. CI/CD pipeline (GitHub Actions — new)

```mermaid
flowchart LR
    PR["Pull request"] --> L["lint + tsc --noEmit"]
    L --> UT["bun test tests/unit/"]
    UT --> EV["exam:verify<br/>(profiles validate)"]
    EV --> MIG["migrate rehearsal<br/>on ephemeral Postgres service"]
    MIG --> FLOW["exam:verify:cbt + :flow<br/>(seeded Postgres)"]
    FLOW --> SEC["admin-route guard probes<br/>401/403 contract tests"]
    SEC --> BUILD["next build"]
    BUILD --> PREVIEW["Vercel preview<br/>(staging data)"]
    PREVIEW -->|merge to main| STG["Staging deploy<br/>+ migrate deploy"]
    STG -->|smoke: /api/health, /api/exams| PROD["Production deploy<br/>(tagged) + migrate deploy<br/>+ post-deploy smoke"]
    PROD --> RB{"rollback if smoke fails"}
    RB -->|yes| ROLL["Vercel instant rollback<br/>+ forward-only note (§9)"]
```

Notes:
- Ephemeral Postgres service container (GitHub Actions `services:`) runs the same migrations and the three verify scripts — the CBT quality gates the repo already ships (`exam:test`, `exam:verify`, `exam:verify:cbt`, `exam:verify:flow`) become CI-enforced.
- Vercel deployments are API-driven from CI (or Git-integrated with required checks).
- Migration runs `prisma migrate deploy` **before** the new code receives traffic (Vercel build step order documented in the workflow).

## 8. Observability

| Signal | Source | Action |
|---|---|---|
| Health | `GET /api/health` (existing: DB latency, storage/email/AI/search providers) | uptime probe; add `cbt` section reporting profile-store reachability |
| Structured logs | Vercel logs / Docker JSON logs; CBT routes log correlation id + `CbtAttemptError.code` (no PII/answers in logs) | error alerting on 5xx rate |
| Attempt metrics | denormalized counters (`status`, `submittedReason`) | dashboard: active attempts, submit latency, autosave failure rate |
| Audit | `ExamAuditEvent` table | admin queryable; exportable |
| Client telemetry | `cbt:error` postMessage events (embed), toast+retry in-app | aggregation deferred until volume justifies |

Alert thresholds (initial): health DB latency > 2 s sustained; 5xx rate > 1% on `/api/exams/**`; autosave failure rate > 5%.

## 9. Rollout and rollback

**Rollout (staged, matching the roadmap phases):**
1. Phase 0 ops fixes (env secrets) — no code, instant.
2. Baseline migration on staging (restored dump) → production, out of hours.
3. Additive CBT schema + guarded admin routes — feature-flagged (`NEXT_PUBLIC_CBT_ENABLED`) so a regression can be hidden without rollback.
4. Each phase deploys behind the CI gates in §7.

**Rollback:**
- Application: Vercel instant rollback (previous build) or Docker image re-tag — additive schemas mean old code runs safely against the evolved DB (nullable columns are ignored).
- Migrations: forward-only policy; a bad migration is fixed by a compensating forward migration (reviewed like any other), never by rolling back data. This is why every migration is additive and reversible-by-compensation by design (07 §9).

## 10. Capacity notes (target scale)

| Dimension | Estimate | Basis |
|---|---|---|
| Concurrent candidates | 200–500 | institutional deployment target |
| Requests/candidate/min | ~2.5 (autosave ~1, heartbeat ~2) | debounced autosave + 30 s heartbeat |
| Serverless function duration | < 100 ms typical (DB-bound) | existing route thinness |
| DB write volume | ~1–2 writes/candidate/min | responsesJson update + counters |
| Attempt row size | 30–150 KB (3 JSON docs) | 65–150 question papers |
| Storage growth | ~10⁴ attempts/year ⇒ 1–1.5 GB | fits comfortably in managed Postgres |

No exotic scaling is required inside these bounds — which is precisely why the modular monolith wins today and the extraction triggers (§6) are load-based, not speculation-based.

## 11. Runbook summary

- **Deploy (M1):** push tag → CI gates → staging deploy + `migrate deploy` + smoke → production promote + smoke → verify `/api/health` and `/api/exams`.
- **Deploy (M2 rehearsal):** `docker compose up` on a staging VPS with `NEXT_PUBLIC_CBT_STANDALONE=true`, independent Postgres volume, seeded banks/profiles (export tools from §3.1), run `exam:verify:cbt` against it.
- **Exam-day ops:** pre-warm check (health + catalogue), rate-limit budget review, change-freeze window, live active-attempt dashboard, post-window analytics export.
