# 06 — Unified CBT System Architecture

**Status:** Proposed architecture (no implementation yet)
**Basis:** Repository audit in `01`–`03`; existing code paths cited throughout are real files in this repository.
**Scope:** One reusable, configuration-driven examination engine supporting UGC NET Paper I, UGC NET CS Paper II, GATE CS and GATE DA, extensible to future examinations without engine changes.

---

## 1. Design principles

| # | Principle | Consequence in this design |
|---|---|---|
| P1 | **Configuration over code.** No examination's rules may be hardcoded in the engine. All pattern differences live in versioned `ExamProfile` data (see 09). | The engine (`src/lib/exam/**`) keeps its pure-function, data-driven design; new exams = new profile records + content. |
| P2 | **Modular monolith first.** The NETPrep app already hosts the UI, identity, database and deployment. | CBT ships as modules inside the Next.js app; extraction to a separate service is a deployment decision, not a rewrite (see §8 and 11). |
| P3 | **Additive evolution.** Existing models (`Question`, `QuestionTranslation`, `ExamAttempt`, `User`…) are reused and extended; never duplicated. | New entities are limited to `QuestionBank`, `ExamProfileRecord`, `ExamAuditEvent` and nullable columns on `Question` (see 07). |
| P4 | **Server authority.** Timing, scoring, answer keys, and attempt state are owned by the server. The client is a rendering surface. | Already true in `src/lib/cbt/attempt.ts` (expiresAt-driven timing, idempotent finalization, sanitized papers) — formalized as a system invariant. |
| P5 | **Backward compatibility.** Every existing route, model and seeded bank keeps working. | `/api/exams/**` contracts are frozen; new capabilities are added beside them. |
| P6 | **Tenant-safe, exam-safe boundaries.** Access is scoped by user, bank and attempt; papers are frozen snapshots immune to later content edits. | Isolation rules in §6.4 and 10 §4. |
| P7 | **Auditable configuration.** Profiles are versioned, immutable once published, and every administrative action is logged. | `ExamProfileRecord` + `ExamAuditEvent` (07 §5–6). |

## 2. System topology

```mermaid
flowchart TB
    subgraph CLIENT["Client tier"]
        RUNNER["Exam Runner SPA<br/>(exam-instructions / exam-runner / exam-result)"]
        CATALOGUE["Catalogue & History UI<br/>(mock-tests-view, exam-history-view)"]
        ADMIN["Admin Console<br/>(admin-view tabs)"]
        EMBED["Embedded host<br/>(iframe / integration package)"]
    end

    subgraph APP["Next.js application (modular monolith)"]
        direction TB
        subgraph EDGE["API layer — src/app/api"]
            EXAMS["/api/exams/**<br/>(first-party, existing)"]
            ADMIAPI["/api/exams/admin/**"]
            EMBEDAPI["/api/v1/cbt/**<br/>(public embed API)"]
        end
        subgraph SERVICES["Service layer — src/lib/cbt"]
            SESSION["Session Engine<br/>(attempt lifecycle)"]
            DELIVERY["Delivery Engine<br/>(pool → selection → paper)"]
            PROFILES["Profile Registry<br/>(versioned store)"]
            BANKS["Bank Management"]
            ANALYTICS["Analytics rollups"]
        end
        ENGINE["Pure Examination Engine — src/lib/exam<br/>types · schema · validate · blueprint · fractions · paper · scoring · registry"]
        GUARD["Auth/RBAC adapters · rate limit · audit"]
    end

    DB[("PostgreSQL — Prisma<br/>Question banks · ExamProfileRecord · ExamAttempt · Users")]
    IDP["NETPrep Identity<br/>(NextAuth: credentials / OAuth / embed tokens)"]

    RUNNER --> EXAMS
    CATALOGUE --> EXAMS
    ADMIN --> ADMIAPI
    EMBED --> EMBEDAPI
    EXAMS --> SESSION
    ADMIAPI --> PROFILES
    EMBEDAPI --> SESSION
    SESSION --> DELIVERY
    DELIVERY --> ENGINE
    PROFILES --> ENGINE
    SESSION --> DB
    DELIVERY --> DB
    PROFILES --> DB
    BANKS --> DB
    ANALYTICS --> DB
    EXAMS --> GUARD
    ADMIAPI --> GUARD
    EMBEDAPI --> GUARD
    GUARD --> IDP
    ANALYTICS --> ENGINE
```

Key property: **the engine is a leaf dependency** — pure TypeScript with no database, React or network imports (enforced today by its README contract). Everything above it may be swapped or extracted independently.

## 3. Layer-by-layer design (A–L)

### A. Examination Profile Registry

**Responsibility.** Store, validate, version and resolve exam patterns; answer "which pattern governs an attempt at time T".

- **Current state:** profiles are immutable frozen TS objects (`src/lib/exam/profiles/*.ts`) registered into `ExamProfileRegistry` (`registry.ts`) with version + effective-date resolution; a dormant `ExamCycle` DB model duplicates a subset of this (conflict 3.1 in 03).
- **Target design:**
  - New `ExamProfileRecord` table (07 §4) is the **canonical store**; the profile JSON is validated by the engine's Zod schema (`src/lib/exam/schema.ts`) + semantic validator (`validate.ts`) *before* insert — the engine types remain the single schema.
  - A `ProfileStore` adapter with the same lookup surface as `ExamProfileRegistry` (`get`, `resolve(code, {at})`, `versions`, `listByFamily`), cached per request; frozen (deep-frozen objects) after load.
  - **Seeding:** existing TS profiles become `source: 'seed'` rows via a one-time sync script; admin-authored profiles get `source: 'admin'`. Both are immutable once `published`; only `draft` rows can be replaced (registry semantics preserved).
  - Lifecycle: `draft → published → retired` with `supersedes`, `effectiveFrom/To` — identical to the current registry state machine (documented in 09 §2).
  - Attempt safety: `ExamAttempt` already denormalizes `profileCode + profileVersion`, and the delivered paper is frozen in `paperJson`, so retiring a profile never corrupts historical results.
- **Interfaces:** `ProfileStore.resolve(code, at?)`, `ProfileStore.register(json)` (admin), `summarizeProfile(profile)` (existing in `catalogue.ts`).

### B. Question Bank Management

**Responsibility.** Own question content lifecycle: authoring → validation → review → publication → per-bank availability.

- **Current state:** single global `Question` pool; typed authoring banks under `content/ugc-net/` with `AUTHORING.md` + machine verification (`scripts/validate-ugc-bank.ts`); import-to-review-queue (`scripts/import-ugc-bank.ts`, `status:'review'`); admin approval (`/api/admin/questions/review`); availability computed from the pool (`src/lib/cbt/availability.ts`).
- **Target design:**
  - `QuestionBank` entity (`code`, `family`, `subjectCode`, `status`, owner metadata) + nullable `Question.bankId` (07 §3). `bankId = null` preserves today's global pool exactly — **zero backfill required to stay compatible**; a one-time mapping script assigns banks later.
  - Profile → bank binding via `profile.metadata.bankCodes` (a profile draws only from its banks; profiles without banks keep global behaviour — backward compatible by construction).
  - Bank-scoped review queue and stats (admin UI filters), bank-scoped availability per profile.
  - Authoring standard generalizes: `content/<bank>/AUTHORING.md` with per-bank validators; new verification kinds for MSQ/NAT (09 §7, roadmap 2b).
  - **Invariants:** questions never move between banks; publication (`status:'published'`) remains the only deliverable state; `fingerprint` uniqueness guards dedup across banks.

### C. Question Delivery Engine

**Responsibility.** Turn a profile + bank(s) into a validated, frozen, key-bearing paper.

- **Current state (reused as-is):** `question-pool.ts` (strict candidate conversion, rejects malformed rows), `selection.ts` (deterministic: verified-first, difficulty-ranked, round-robin by topic), `paper-builder.ts` (snapshot + engine validation *before* attempt creation), `availability.ts` (content-derived gating).
- **Target additions:**
  - Bank-scoped pool loading (signature-compatible: `loadCbtQuestionPool(profile?)`).
  - Dry-run assembly API for admins (assemble + validate without creating an attempt).
  - Optional selection strategies (registered as data-driven selectors: `topic-balanced` default; `year-stratified`, `difficulty-target` for future mock generation) — selected by `SelectionPolicy.mode` in the profile, never by exam-specific branches.
  - Randomization: profile `navigation.questionOrder/optionOrder` already declare `fixed | randomized`; delivery engine applies them at snapshot time with a recorded seed in the snapshot (reproducible audit).

### D. Candidate Examination Session Engine

**Responsibility.** Own the attempt state machine from acknowledgement to submission.

- **Current state (reused):** `startAttempt` (ack → resume-or-create, one active attempt per profile per user, availability-gated), `saveAttempt` (normalized patches + position merge), `heartbeat`, `submitAttempt` (idempotent, client merge), expiry finalization on every read; statuses `in_progress | submitted | abandoned`.
- **Target additions:**
  - Explicit `POST /api/exams/attempts/[id]/abandon` (status already exists in the model).
  - **Compensatory time:** `startAttempt` computes `durationSec` from profile duration **plus** the candidate's approved accommodation (accessibility config in profile × per-candidate entitlement, 09 §5); `expiresAt` already derives from `durationSec`, so this is a pure computation change.
  - Session integrity events (audit-only counters: duplicate-tab detection via heartbeat versioning, blur events) — see 10 §6.

### E. Answer Persistence Engine

**Responsibility.** Durable, merge-safe, tamper-evident storage of candidate responses.

- **Current state (reused):** `responsesJson` on `ExamAttempt`, normalized response patches (`normalizeResponse`), position persistence, per-question `timeSpentSec` clamped, `lastSavedAt`/`lastHeartbeatAt`; autosave debounced client-side (`ui-config.ts`), idempotent save after submission (returns payload without mutation).
- **Target design:** keep the JSON document as the transactional store (correct for single-writer sessions) **plus** an append-only `ExamResponseEvent` outbox? → **Decision: NO.** A per-keystroke event table would multiply writes for marginal value at this scale. Instead: (a) autosave remains debounced server merge; (b) `resultJson` + denormalized counters give analytics; (c) integrity hashes: `responsesJson` gets a server-side HMAC chain (`ExamAttempt.responsesHash`) refreshed on each save so post-hoc tampering is detectable (10 §5).

### F. Examination Timer and Navigation

**Responsibility.** Clock authority, section navigation policy, palette state.

- **Current state (reused):** server-authoritative `expiresAt` (client countdown is display only); every read/mutation finalizes expired attempts; heartbeat returns `remainingSec`; navigation policy from profile `NavigationConfig` (backward nav, section switching, section locking `none | sequential`, review marking, answer change, palette, per-section timers with `lockAfterExpiry`, question/option order, calculator); palette state machine in `src/lib/cbt/status.ts`.
- **Target additions:**
  - Section-timer enforcement server-side for `SectionTiming.durationMinutes` profiles (currently declared in the type; enforcement is additive in `saveAttempt` — reject writes into a locked/expired section).
  - Accessibility timer adjustments surfaced to the runner UI (extra time shown separately, per official compensatory-time convention).

### G. Marking and Evaluation Engine

**Responsibility.** Score responses against frozen keys under profile rules.

- **Current state (reused, frozen semantics):** `src/lib/exam/scoring.ts` — MCQ full/negative (exact rationals 1/3, 2/3 via `fractions.ts`), MSQ exact-match no-partial, NAT precision + tolerance (absolute/relative/none), dropped-question policies, totals clamping, section breakdowns, per-question exact fractions; validated by `exam-scoring.test.ts` and all-correct checks in `verify-cbt-content.ts`.
- **Target additions (profile-driven, still no exam branches):**
  - **Partial marking as configuration** (09 §4.3): `marking.multiple.partialMarkingPolicy: 'none' | 'exact' | 'per-option'` with `perOptionCredit` — UGC/GATE ship `'none' | 'exact'` exactly as today; the engine supports officially-sanctioned partial schemes for future exams (e.g. some state exams) without code changes.
  - `marking.incorrect.numeric` stays `'none'`-configurable as today.
  - Scoring is only invoked on the server from `finalizeWithResponses` (invariant, kept).

### H. Result Generation

**Responsibility.** Produce, persist and expose explainable results.

- **Current state (reused):** `CbtResult` (`totals`, `sections`, `papers`, `units`, `exact`, full `review[]` with keys + explanations after submission) persisted as `resultJson`; denormalized SQL counters on `ExamAttempt` for cheap history queries; `getAttemptResult` exposes it.
- **Target additions:** result export (PDF certificate-style, CSV) — deferred, listed in roadmap 4.5; percentile/normalization explicitly **out of scope** until official cut-off data exists (never invented).

### I. Performance Analytics

**Responsibility.** Aggregate attempt outcomes into student and admin insight.

- **Design:** two read models.
  - **Student:** `GET /api/exams/attempts` (history) + dashboard merge (recent scores, best score, weak units from `resultJson.units`, time management) — computed from denormalized `ExamAttempt` columns (`score`, `maxMarks`, `correctCount`, `penalty`, index `[userId, createdAt]`); legacy `MockTestAttempt` and `Attempt` data remain visible alongside with badges.
  - **Admin/institutional:** bank-level availability rollups, per-unit difficulty vs accuracy heat maps, attempt volumes — computed from `resultJson` via SQL JSON access or periodic rollup table if volumes demand (decision deferred until >10⁴ attempts; documented in 07 §8).
  - Analytics never re-score; they read persisted results only.

### J. Administrative Management

**Responsibility.** Profiles, banks, review queue, dry-runs, audit.

- **Design:** extend the existing `admin-view.tsx` shell with "Exam Profiles" and "Banks" tabs; endpoints under `/api/exams/admin/**` (08 §5) all behind RBAC (`role: admin` — see K). Every mutation writes an `ExamAuditEvent` (07 §6). Dry-run assembly reuses `buildCbtPaper` without creating attempts.

### K. Authentication and Authorization Adapters

**Responsibility.** Identity, roles, and exam-safe access boundaries for first-party and embedded use.

- **Current state:** NextAuth v4 JWT (credentials + optional Google/GitHub), `getCurrentUserId` demo fallback (read-only public browsing), `User.role` unused, admin routes unguarded (top audit finding).
- **Target design (adapter, not rewrite):**
  ```mermaid
  flowchart LR
      subgraph Adapters["CbtIdentityProvider (interface)"]
          NEXTAUTH["NextAuthProvider<br/>(first-party sessions)"]
          EMBEDP["EmbedTokenProvider<br/>(signed host tokens)"]
          DEMO["DemoProvider<br/>(read-only, flag-gated)"]
      end
      RESOLVER["IdentityResolver"]
      RBAC["RoleGuard<br/>student · exam_admin · admin"]
      SESSIONE["Session Engine"]
      NEXTAUTH --> RESOLVER
      EMBEDP --> RESOLVER
      DEMO --> RESOLVER
      RESOLVER --> RBAC
      RBAC --> SESSIONE
  ```
  - `getCbtIdentity()` (existing in `candidate.ts`) is the seam; it returns `{userId, candidate}` from whichever provider is configured — first-party sessions, signed embed tokens (10 §8) or (behind a feature flag) the demo provider.
  - **Policy change (breaking-surface, non-breaking-contract):** attempt **mutations** require a real identity; the demo provider can only read catalogues. This closes the demo-user-in-exams hole without touching public study features.
  - RBAC matrix in 10 §3; enforcement in `src/middleware.ts` + a `requireRole()` helper (route-agnostic so both integrated and standalone deployments use it).

### L. Integration and Embedding Layer

**Responsibility.** Make the CBT embeddable by external hosts (other NETPrep surfaces, partner LMS sites) and runnable standalone.

- **Design:** three supported integration surfaces, all backed by the same service layer:
  1. **In-app** (default): existing views + hash router (`#/exam/...`).
  2. **REST API:** `/api/v1/cbt/**` — the same catalogue/start/save/submit/result contracts, authorized by **signed embed tokens** (short-lived JWT carrying `hostId`, `externalUserId`, `profileCode` scope) instead of cookies. CORS allowlist per host.
  3. **Iframe + integration package:** a `@netprep/cbt-embed` package that renders the iframe, handles the postMessage handshake (08 §8), and exposes lifecycle callbacks (`onStart`, `onSubmit`, `onResult`). The iframe URL is `/embed/exam?token=...` (a thin page reusing the same runner components).
- The embedding layer **never bypasses** P4 (server authority): hosts get results only through the API after server-side submission.

## 4. Cross-cutting invariants (must hold in every layer)

1. Answer keys never reach the browser before submission (`sanitizePaper`, asserted by `verify-cbt-flow.ts`).
2. An attempt is immutable after `submitted`; resubmission is idempotent.
3. Timing derives from `expiresAt` on the server; expiry finalization happens on every read or mutation.
4. Attempt access is scoped by `{id, userId}` (cross-user reads 404, not 403 — no existence leak).
5. One `in_progress` attempt per `(userId, profileCode)`.
6. Delivered papers are frozen snapshots; later bank edits never mutate a live or historical attempt.
7. Profiles are immutable once published; attempts pin `profileCode + profileVersion`.
8. Scoring consumes only validated papers (`validateExamPaper` before `scoreExam`).

## 5. Request lifecycles (overview — full contracts in 08)

**Start / resume attempt**

```mermaid
sequenceDiagram
    participant C as Client (instructions view)
    participant A as POST /api/exams/attempts
    participant S as startAttempt (Session Engine)
    participant D as Delivery Engine
    participant E as Exam Engine
    participant DB as PostgreSQL
    C->>A: { profileCode }
    A->>S: identity + profileCode
    S->>S: resolveProfile (published?)
    alt in_progress attempt exists
        S->>DB: finalizeExpired if past expiresAt
        S-->>C: 200 resumed payload (sanitized paper)
    else no active attempt
        S->>D: load bank-scoped pool, availability
        D->>E: selectCbtPaper + buildCbtPaper
        E-->>D: frozen snapshot (validated)
        D-->>S: snapshot + examPaper
        S->>DB: create ExamAttempt (paperJson, expiresAt, ack)
        S-->>C: 201 payload { attempt, paper }
    else content insufficient
        S-->>C: 409 CONTENT_UNAVAILABLE
    end
```

**Submit / expiry** — see 08 §7 (idempotent submit, server-side expiry finalization, result persistence).

## 6. Tenant-safety and exam-safety boundaries

| Boundary | Rule | Enforcement point |
|---|---|---|
| User → attempts | Attempt reads/mutations require `attempt.userId === identity.userId` | `loadAttemptRow` (404 on mismatch) |
| User → active attempt | Single `in_progress` per profile | `startAttempt` resume-or-create |
| Profile → banks | Pool loading intersects profile's `bankCodes` | Delivery Engine |
| Admin → surfaces | Role check + audit event on every mutation | middleware / `requireRole()` + `ExamAuditEvent` |
| Host (embed) → profiles | Embed token scopes `profileCode` (and optionally `bankCode`) | EmbedTokenProvider + route guards |
| Content edits → attempts | Frozen `paperJson` snapshot at attempt creation | Delivery Engine (by construction) |
| Profile retirement → attempts | Attempt pins code+version; frozen snapshot carries rules | Profile Registry (by construction) |

## 7. Backward-compatibility strategy

- **API:** `/api/exams/**` request/response shapes frozen (they already match 08 §3). New features (history, abandon, admin, embed) are separate routes.
- **Database:** only additive DDL; every new column nullable or defaulted; `bankId` null = legacy global pool. Baseline migration first (07 §9).
- **UI:** the SPA shell, hash-router resume semantics and view keys unchanged; new views added to the router.
- **Engine:** `ExamProfile` gains optional fields with defaults equal to today's hardcoded behaviour (partial marking defaults to exact/no-partial; accessibility defaults to none) — shipped profiles validate identically before and after.
- **Data:** existing `ExamAttempt` rows remain valid (all new columns nullable); legacy mock/PYQ systems untouched.

## 8. Modular monolith vs separate deployment

**Decision: modular monolith first.** Rationale: the app already provides identity, database, UI, deployment and observability; the engine is already isolated as pure modules; exam traffic at institutional scale (hundreds of concurrent candidates) fits a single Next.js deployment; splitting now would duplicate auth, DB and ops for no gain.

**Extraction triggers (any two met ⇒ design separate deployment, see 11 §6):**
1. Sustained >500 concurrent attempt sessions (heartbeat/autosave load measurably degrading study-content routes).
2. An external host needs SLA/isolation NETPrep cannot share (compliance-driven tenancy).
3. Exam scheduling windows requiring independent scaling or maintenance windows.
4. A proctored, high-stakes mode needing lockdown browser/websocket invigilation (different runtime profile).

Because layers K (identity adapters) and L (embed API) already draw the seams, extraction is a deployment action: point a second instance of the same codebase (feature-flagged: exam-only, `NEXT_PUBLIC_CBT_STANDALONE`) at the same or an independent database.

## 9. Major design decisions (ADR summary)

| ADR | Decision | Alternatives rejected | Rationale |
|---|---|---|---|
| ADR-1 | Reuse `src/lib/exam` as the single scoring/configuration core | Rewrite engine; per-exam engines | Engine is pure, tested, verified; per-exam code violates P1 |
| ADR-2 | Profiles persisted in DB (`ExamProfileRecord`), seeded from TS | Keep TS-only profiles; use `ExamCycle` | Runtime authoring + versioning + audit without code deploys; `ExamCycle` lacks sections/marking depth (conflict 3.1) |
| ADR-3 | Bank dimension via `QuestionBank` + `Question.bankId` | Separate tables per bank; new global exam model | Preserves engine/admin/dedup/translation code paths; P3 |
| ADR-4 | `responsesJson` stays a JSON document (+ integrity hash) | Per-response event table | Single-writer session semantics; write amplification not justified; P2 |
| ADR-5 | RBAC via middleware + `requireRole()`, roles on JWT | Route-by-route ad-hoc checks; separate auth service | One enforcement point; works integrated and standalone |
| ADR-6 | Embed API = same service layer with signed tokens + `/api/v1/cbt` namespace | Cookie-based iframe sharing; full public API | Isolates first-party contracts (P5); explicit host trust; 10 §8 |
| ADR-7 | Accessibility/compensatory time as profile + entitlement computation | Hardcoded extra time; per-attempt manual edits | Official rules vary by exam; auditable; engine stays generic |
| ADR-8 | Partial marking as profile configuration | Keep exact-match hardcoded | "If officially applicable" is a pattern property, not an engine property; future exams need it |
| ADR-9 | Postgres-only for CBT data | Keep SQLite dev path for exams | Schema already uses `@db.Text`; migrations must be single-dialect (07 §9) |
| ADR-10 | Analytics read persisted results only (never re-score) | Recompute from responses | Immutability + performance; historical explainability |

## 10. Traceability to the audit

Every layer above is grounded in the audit: A→`registry.ts`/profiles (02 §4.1); B→`content/ugc-net` + review queue (02 §8); C→`question-pool/selection/paper-builder` (02 §4.2); D→`attempt.ts` lifecycle (02 §4.2); E→`saveAttempt`/`responsesJson`; F→`NavigationConfig`/`status.ts`; G→`scoring.ts`/`fractions.ts`; H→`buildResult`/`resultJson`; I→dashboard/analytics views (02 §5); J→admin-view + review route; K→auth findings (01 §5); L→new (driven by the brief). Gaps mapped in 03 drive the additions, never replacements.
