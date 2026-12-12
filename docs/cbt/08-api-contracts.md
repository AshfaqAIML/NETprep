# 08 — API Contracts for the Unified CBT System

**Scope:** HTTP contracts for the CBT subsystem. The **first-party surface (`/api/exams/**`) is frozen** — the shapes below match the code shipped today (`src/lib/cbt/types.ts`), so the SPA keeps working unmodified. New capabilities (history, admin, embed) are added as new routes. All JSON, all UTF-8.

---

## 1. Conventions

| Concern | Contract |
|---|---|
| Content type | `application/json; charset=utf-8` (except `/api/books/[id]/file` legacy) |
| Dates | ISO-8601 UTC strings (e.g. `2026-12-12T10:33:03.765Z`) |
| IDs | Opaque strings (cuid); never rely on format |
| Auth (first-party) | NextAuth session cookie; role claims on the JWT (`id`, `role`) |
| Auth (embed) | `Authorization: Bearer <embed-token>` — short-lived signed JWT (`hostId`, `externalUserId`, `scope`) |
| Errors | Uniform envelope, machine-readable `code`: `{"error": "<message>", "code": "<CODE>"}` (existing `CbtAttemptError` shape in `src/lib/cbt/http.ts`) |
| Versioning | First-party routes are unversioned and frozen. The embed/external surface is namespaced `/api/v1/cbt/**`; breaking changes → `/api/v2/cbt/**` (never in place) |
| Rate limits | Auth + attempt routes: `RATE_LIMIT_PER_MINUTE` (default 120/min/IP); submit/start are idempotent-safe to retry |
| Idempotency | `submit` is idempotent (replay returns the same result); `start` resumes rather than duplicating |
| CORS | First-party: same-origin only. `/api/v1/cbt/**`: allowlist per registered host |

### Error code catalogue

| Code | HTTP | Produced by (existing code) | Meaning |
|---|---|---|---|
| `INVALID_REQUEST` | 400 | attempt/start validation | Missing/invalid body field |
| `INVALID_RESPONSE` | 400 | `saveAttempt` | Response references a question not in the attempt, or malformed patch |
| `ATTEMPT_NOT_FOUND` | 404 | `loadAttemptRow` | No attempt with `{id, userId}` — includes cross-user access (no existence leak) |
| `ATTEMPT_NOT_ACTIVE` | 409 | `submitAttempt`/`saveAttempt` | Attempt already submitted/abandoned |
| `PROFILE_NOT_FOUND` | 404 | `getCbtProfileDetail` | Unknown profile code |
| `PROFILE_NOT_PUBLISHED` | 409 | `startAttempt` | Profile is draft/retired |
| `CONTENT_UNAVAILABLE` | 409 | `startAttempt` | Bank(s) cannot assemble the paper (availability note included) |
| `UNAUTHORIZED` | 401 | new guards | No session / invalid embed token |
| `FORBIDDEN` | 403 | new guards | Role insufficient |
| `RATE_LIMITED` | 429 | new limiter | Too many requests |
| `EXAM_INTEGRITY` | 409 | new (06 §6) | Write into a locked/expired section, or responsesHash mismatch |
| `INTERNAL` | 500 | `cbtErrorResponse` fallback | Unexpected failure (logged, correlation id returned) |

## 2. Endpoint map

| # | Method & path | Auth | Purpose | Status |
|---|---|---|---|---|
| E1 | `GET /api/exams` | public (demo allowed) | Catalogue: startable profiles, upcoming, active attempts | **existing — frozen** |
| E2 | `GET /api/exams/{code}` | public | Profile detail + availability + active attempt | **existing — frozen** |
| E3 | `POST /api/exams/attempts` | session required | Start/resume attempt (`{profileCode}`) | existing (auth tightened) |
| E4 | `GET /api/exams/attempts/{id}` | session (owner) | Attempt payload (sanitized paper) | **existing — frozen** |
| E5 | `PUT /api/exams/attempts/{id}` | session (owner) | Save response/position patches | **existing — frozen** |
| E6 | `POST /api/exams/attempts/{id}/heartbeat` | session (owner) | Server clock, remaining seconds | **existing — frozen** |
| E7 | `POST /api/exams/attempts/{id}/submit` | session (owner) | Submit (idempotent) | **existing — frozen** |
| E8 | `GET /api/exams/attempts/{id}/result` | session (owner) | Scored result + review | **existing — frozen** |
| E9 | `GET /api/exams/attempts?profileCode=&limit=` | session | Attempt history (new) | new |
| E10 | `POST /api/exams/attempts/{id}/abandon` | session (owner) | Explicit abandon | new |
| A1 | `GET /api/exams/admin/profiles` | `exam_admin`/`admin` | List profile versions + status | new |
| A2 | `POST /api/exams/admin/profiles` | `exam_admin`/`admin` | Create/replace **draft** profile (validated) | new |
| A3 | `POST /api/exams/admin/profiles/{id}/publish` | `exam_admin`/`admin` | Publish (immutable thereafter) | new |
| A4 | `POST /api/exams/admin/profiles/{id}/retire` | `exam_admin`/`admin` | Retire (effectiveTo handling) | new |
| A5 | `GET /api/exams/admin/banks` | `exam_admin`/`admin` | Banks + availability rollups | new |
| A6 | `POST /api/exams/admin/dry-run` | `exam_admin`/`admin` | Assemble + validate paper without creating an attempt | new |
| B1 | `GET /api/v1/cbt/catalogue` | embed token | Same catalogue shape as E1, scoped to token | new |
| B2 | `POST /api/v1/cbt/attempts` | embed token | Start/resume for `externalUserId` | new |
| B3 | `GET/PUT/POST /api/v1/cbt/attempts/{id}` (+`/submit`, `/result`) | embed token | Mirrors E4–E8 with token identity | new |
| B4 | `POST /api/v1/cbt/exchange-token` | host credentials (server-to-server) | Exchange long-lived host secret → short-lived embed token | new |

Existing admin question routes (`/api/admin/questions*`) gain the same RBAC guards (behaviour otherwise unchanged; documented in 10 §3).

## 3. First-party contracts (frozen) — request/response examples

### E1 `GET /api/exams` → 200

```json
{
  "entries": [
    {
      "profile": {
        "id": "gate-cs-2027", "code": "GATE-CS-2027",
        "name": "GATE 2027 Computer Science and Information Technology",
        "shortName": "GATE CS 2027", "family": "GATE", "authority": "IIT_MADRAS",
        "subjectCode": "CS", "subjectName": "Computer Science and Information Technology",
        "examYear": 2027, "session": null, "version": "1.0.0", "status": "published",
        "durationMinutes": 180, "totalQuestions": 65, "totalMarks": 100,
        "questionTypes": ["single", "multiple", "numeric"],
        "sections": [
          { "id": "general-aptitude", "code": "GA", "name": "General Aptitude",
            "kind": "general-aptitude", "order": 1, "questionCount": 10, "marks": 15,
            "parentIds": [], "parentNames": [], "questionTypes": ["single"] }
        ],
        "marking": { "correct": "full-marks", "incorrect": { "single": { "mode": "fraction-of-question-marks", "fraction": { "numerator": 1, "denominator": 3 } } } },
        "language": { "default": "en", "available": ["en"], "bilingual": false, "fallback": "en" },
        "navigation": { "allowBackwardNavigation": true, "showQuestionPalette": true, "calculator": "virtual", "questionOrder": "fixed", "optionOrder": "fixed", "...": "..." },
        "result": { "roundingDecimals": 2, "clampTotalToZero": true },
        "instructions": ["The paper contains 65 questions worth 100 marks..."],
        "publishedAt": "2026-11-15", "effectiveFrom": "2026-11-15",
        "derivedPractice": false, "officialPattern": true
      },
      "availability": { "available": true, "requirements": [
        { "label": "General Aptitude questions", "required": 10, "available": 12, "unit": "questions" }
      ]},
      "activeAttempt": null
    }
  ],
  "upcoming": [
    { "profile": { "code": "GATE-DA-2027", "...": "..." },
      "availability": { "available": false, "requirements": [
        { "label": "Data Science & AI questions", "required": 55, "available": 0, "unit": "questions" }
      ], "note": "GATE DA content is in preparation..." } }
  ],
  "candidate": { "name": "Kamraan", "id": "NETP-2026-418253" }
}
```

### E3 `POST /api/exams/attempts` — start / resume

Request: `{"profileCode": "GATE-CS-2027"}` · Response **201** (new) or **200** (resumed):

```json
{
  "resumed": false,
  "attempt": {
    "id": "cmc7x9q2m0003ab1x2k3m4n5",
    "status": "in_progress",
    "profileCode": "GATE-CS-2027", "profileVersion": "1.0.0",
    "profileName": "GATE 2027 Computer Science and Information Technology",
    "profileFamily": "GATE", "subjectName": "Computer Science and Information Technology",
    "candidate": { "name": "Kamraan", "id": "NETP-2026-418253" },
    "startedAt": "2026-12-12T10:00:00.000Z",
    "expiresAt": "2026-12-12T13:00:00.000Z",
    "serverNow": "2026-12-12T10:00:00.512Z",
    "remainingSec": 10800, "durationSec": 10800,
    "currentSectionId": "general-aptitude", "currentQuestionId": "cmwkue9jj010nznpgxtit98lw",
    "totalQuestions": 65,
    "counts": { "total": 65, "answered": 0, "notAnswered": 65, "marked": 0,
               "answeredMarked": 0, "visited": 1, "notVisited": 64 },
    "responses": { "cmwkue9jj010nznpgxtit98lw": { "questionId": "cmwkue9jj010nznpgxtit98lw", "visited": true } },
    "lastSavedAt": "2026-12-12T10:00:00.000Z", "lastHeartbeatAt": "2026-12-12T10:00:00.000Z",
    "score": null, "maxMarks": 100, "resultAvailable": false
  },
  "paper": {
    "id": "9f1c2d3e-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
    "profileCode": "GATE-CS-2027", "profileVersion": "1.0.0",
    "profileName": "GATE 2027 Computer Science and Information Technology",
    "profileFamily": "GATE", "subjectName": "Computer Science and Information Technology",
    "generatedAt": "2026-12-12T10:00:00.000Z",
    "language": { "default": "en", "available": ["en"], "bilingual": false },
    "sections": [ { "id": "general-aptitude", "code": "GA", "name": "General Aptitude",
                    "kind": "general-aptitude", "order": 1, "marks": 15,
                    "questionCount": 10, "parentIds": [], "parentNames": [] } ],
    "questions": [
      { "id": "cmwkue9jj010nznpgxtit98lw", "number": 1, "order": 0,
        "sectionId": "general-aptitude", "sectionCode": "GA", "sectionName": "General Aptitude",
        "sectionOrder": 1, "sectionNumber": 1,
        "responseType": "single", "marks": 1, "presentationType": "text",
        "questionText": "Which of the following is the most appropriate word ...",
        "options": [ { "id": "A", "label": "A", "text": "..." }, { "id": "B", "label": "B", "text": "..." },
                     { "id": "C", "label": "C", "text": "..." }, { "id": "D", "label": "D", "text": "..." } ],
        "negativeMarking": { "mode": "fraction", "numerator": 1, "denominator": 3, "label": "−1/3 mark" },
        "numericPrecision": 2,
        "topicName": "Verbal Aptitude", "unitName": "General Aptitude" }
    ]
  }
}
```

> The sanitized question above contains **no** `correctOptionId`, `correctOptionIds`, `numericAnswer` or `explanation` — invariant 1 (06 §4). MSQ questions carry `selectedOptionIds` semantics; NAT questions carry only `numericPrecision` as the candidate hint.

### E5 `PUT /api/exams/attempts/{id}` — save patches

Request (one or both patches):

```json
{
  "response": {
    "questionId": "cmwkue9jj010nznpgxtit98lw",
    "selectedOptionId": "C",
    "markedForReview": false,
    "visited": true,
    "timeSpentSec": 47
  },
  "position": { "currentSectionId": "general-aptitude", "currentQuestionId": "cmwkue9jj010nznpgxtit98lw" }
}
```

Response: the full `CbtAttemptPayload` (same shape as E3, `attempt.responses` updated). Errors: `ATTEMPT_NOT_FOUND` 404, `INVALID_RESPONSE` 400, `ATTEMPT_NOT_ACTIVE` 409 (already submitted), `EXAM_INTEGRITY` 409 (locked section). Saving to a submitted attempt is a no-op returning current payload (idempotent).

### E6 `POST /api/exams/attempts/{id}/heartbeat` → 200

```json
{ "serverNow": "2026-12-12T11:00:00.201Z", "remainingSec": 7199,
  "status": "in_progress", "submittedAt": null, "submittedReason": null, "resultAvailable": false }
```

### E7 `POST /api/exams/attempts/{id}/submit`

Request: `{"responses": { "<questionId>": { "selectedOptionId": "A", "visited": true, "timeSpentSec": 62 } }, "reason": "manual" }`
Client sends its merged local responses; the server merges with stored ones (client wins on conflict — matches today's `submitAttempt`). Response: `CbtSubmitResponse { attempt, result }` (shapes in E8). Replay returns the identical stored result (idempotent).

### E8 `GET /api/exams/attempts/{id}/result` → 200 (excerpt)

```json
{
  "attemptId": "cmc7x9q2m0003ab1x2k3m4n5",
  "profile": { "id": "gate-cs-2027", "code": "GATE-CS-2027", "name": "GATE 2027 ...", "version": "1.0.0", "family": "GATE" },
  "candidate": { "name": "Kamraan", "id": "NETP-2026-418253" },
  "submittedAt": "2026-12-12T12:44:10.000Z", "submittedReason": "manual",
  "durationSec": 10800, "timeSpentSec": 9850,
  "totals": { "questionCount": 65, "answered": 58, "correct": 41, "incorrect": 17, "unanswered": 7,
              "marksAwarded": 82, "penalty": 5.333333, "rawScore": 76.666667, "finalScore": 76.67,
              "maxMarks": 100, "percentage": 76.67, "accuracy": 70.69 },
  "sections": [ { "sectionId": "general-aptitude", "sectionCode": "GA", "sectionName": "General Aptitude",
                  "parentSectionIds": [], "finalScore": 12, "maxMarks": 15, "...": "..." } ],
  "exact": { "rawScore": { "numerator": 230, "denominator": 3 }, "finalScore": { "numerator": 230, "denominator": 3 } },
  "papers": [],
  "units": [],
  "review": [ { "id": "cmwkue9jj010nznpgxtit98lw", "number": 1, "responseType": "single", "marks": 1,
                "correctOptionId": "C", "explanation": "…",
                "response": { "selectedOptionId": "C", "timeSpentSec": 47 },
                "outcome": "correct", "marksAwarded": 1, "penalty": 0, "netMarks": 1,
                "answered": true, "markedForReview": false } ]
}
```

(`papers`/`units` are present for UGC profiles — Paper I/II rollups and official-unit performance; empty arrays for GATE.)

## 4. New first-party routes

### E9 `GET /api/exams/attempts?profileCode=&limit=20` → 200 (session required)

```json
{ "attempts": [
  { "id": "cmc7x9q2m0003ab1x2k3m4n5", "profileCode": "GATE-CS-2027", "profileVersion": "1.0.0",
    "profileName": "GATE 2027 ...", "profileFamily": "GATE", "status": "submitted",
    "startedAt": "2026-12-12T10:00:00.000Z", "submittedAt": "2026-12-12T12:44:10.000Z",
    "totalQuestions": 65, "answeredCount": 58, "correctCount": 41, "score": 76.67,
    "maxMarks": 100, "penalty": 5.33, "timeSpentSec": 9850 } ] }
```

Read from denormalized columns (cheap; index `[userId, createdAt]`). Legacy `MockTestAttempt` rows are surfaced by the existing dashboard endpoints, not merged here.

### E10 `POST /api/exams/attempts/{id}/abandon` → 200 `{ attempt: CbtAttemptState }` — sets `status='abandoned'` (idempotent; only from `in_progress`); writes `ExamAuditEvent('attempt.abandon')`.

## 5. Admin contracts (`/api/exams/admin/**`, role `exam_admin | admin`)

### A2 `POST /api/exams/admin/profiles` — create/replace draft

Request: the full `ExamProfile` JSON (schema in 09). Server pipeline: Zod structural → semantic `validateExamProfile` → checksum → insert/replace `draft`. Response 201: `{ record: { id, code, version, status: "draft", checksum: "sha256:…" }, validation: { ok: true, warnings: [...] } }`. On failure 422: `{ "error": "…", "code": "PROFILE_INVALID", "issues": [ { "path": "sections[1].marks", "code": "SECTION_SUM", "message": "…" } ] }` (issue shape = engine `ValidationIssue`).

### A3 `POST /api/exams/admin/profiles/{id}/publish` → 200 `{ record }` — validates again, flips status, stamps `publishedAt/effectiveFrom`, records `profile.publish` audit event; rejects replacing non-drafts (409 `PROFILE_IMMUTABLE`).

### A6 `POST /api/exams/admin/dry-run` — `{ "profileCode": "GATE-CS-2027" }` (or inline draft profile) → 200 `{ "assembled": true, "questionCount": 65, "totalMarks": 100, "sections": [...], "validation": { "ok": true, "errors": [], "warnings": [] } }` — reuses `buildCbtPaper` without creating an attempt; safe to run any time.

## 6. Embed contracts (`/api/v1/cbt/**`)

- **B4 token exchange (server-to-server):** host backend posts `{ clientId, clientSecret }` (or signs with a shared secret) → `{ "accessToken": "<jwt>", "expiresIn": 900, "scope": { "profileCodes": ["GATE-CS-2027"], "externalUserId": "host-user-8421" } }`. Tokens are 15-min JWTs, audited on issue.
- **B1–B3** mirror E1/E3/E4–E8 one-to-one with two differences: identity comes from the token (`userId = "ext:{hostId}:{externalUserId}"`), and responses set CORS headers for the registered host origin. Contract examples are therefore identical to §3 — one surface, two identity adapters (06 §K).

## 7. Sequence diagrams

**Autosave + heartbeat + expiry (runner lifecycle):**

```mermaid
sequenceDiagram
    participant R as Runner (browser)
    participant API as /api/exams/attempts/{id}
    participant S as Session Engine
    participant DB as PostgreSQL
    loop every answer change (debounced)
        R->>API: PUT { response: {...}, position: {...} }
        API->>S: saveAttempt(id, userId, patch, now)
        S->>DB: load row {id, userId} (404 if foreign)
        S->>S: finalizeExpired if now >= expiresAt
        S->>S: normalizeResponse → merge responses → update hash chain
        S->>DB: update responsesJson, counters, lastSavedAt
        API-->>R: 200 CbtAttemptPayload (sanitized)
    end
    loop every 30s
        R->>API: POST /heartbeat
        S->>DB: update lastHeartbeatAt
        API-->>R: 200 { serverNow, remainingSec, status }
    end
    alt server clock reaches expiresAt
        S->>S: next read/mutation finalizes with reason timer_expired
        S->>DB: status=submitted, resultJson, counters
        R->>API: GET /result
        API-->>R: 200 CbtResult (or payload with resultAvailable=true)
    end
```

**Idempotent submit:**

```mermaid
sequenceDiagram
    participant R as Runner (browser)
    participant SUB as POST .../submit
    participant S as Session Engine
    participant E as Exam Engine (scoring)
    participant DB as PostgreSQL
    R->>SUB: { responses: mergedLocal, reason: manual }
    SUB->>S: submitAttempt(id, userId, input)
    S->>DB: load row {id, userId}
    alt already submitted
        S-->>R: 200 stored result (identical, no recompute)
    else in_progress
        S->>S: finalizeWithResponses(responses)
        S->>E: scoreExam(profile, frozen paper, merged responses)
        E-->>S: ExamScoreResult (+ exact fractions)
        S->>S: buildResult (review[], papers[], units[])
        S->>DB: updateMany guarded by status='in_progress'
        S-->>R: 200 { attempt, result }
    end
```

## 8. Iframe / integration-package contract

**Embed URL:** `https://<host>/embed/exam?token=<embed-token>&profileCode=GATE-CS-2027&mode=runner` — a thin page reusing the same runner components; no app header/footer.

**postMessage handshake (parent ⇄ iframe):**

| Direction | Message | Payload |
|---|---|---|
| parent → iframe | `cbt:init` | `{ nonce, locale? }` |
| iframe → parent | `cbt:ready` | `{ nonce, profileCode, totalQuestions, durationSec }` |
| iframe → parent | `cbt:attempt-started` | `{ nonce, attemptId, expiresAt }` |
| iframe → parent | `cbt:autosaved` | `{ nonce, lastSavedAt, counts }` |
| iframe → parent | `cbt:submitted` | `{ nonce, attemptId }` |
| iframe → parent | `cbt:result` | `{ nonce, totals, sections }` (only if token scope allows result disclosure) |
| iframe → parent | `cbt:error` | `{ nonce, code, message }` |

Rules: every message carries the `nonce` from `cbt:init` (reflection guard); the iframe accepts `cbt:init` only from origins in its configured allowlist; the parent validates `event.origin` against the registered CBT origin. Result disclosure is a token scope (`scope.includeResults`), not an iframe choice. Full security treatment in 10 §8.

## 9. Compatibility statement

- Existing SPA code (`src/lib/api.ts`, `exam-*-view.tsx`) works against E1–E8 with zero changes (the shapes above are the shipped ones).
- The only behavioural change on existing routes: authentication becomes mandatory on attempt mutations (E3, E5–E7) — the SPA already obtains sessions; unauthenticated demo access was an audit finding, not a product feature.
- `/api/mock-tests/**`, `/api/questions/**`, `/api/pyqs/**` are untouched by this design (legacy surface frozen).
