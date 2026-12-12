# 07 — Database Design for the Unified CBT System

**Scope:** PostgreSQL schema evolution for the CBT system. Additive only — no existing table is dropped, renamed, or repurposed; no duplicate question/user/attempt models are introduced. Existing tables keep their current columns and semantics.

---

## 1. Design rules

1. **Additive DDL only.** New columns are nullable or defaulted; new tables link to existing ones by id.
2. **`Question` remains the single question entity.** Banks are a dimension on it (`bankId`), not new tables.
3. **`ExamAttempt` remains the single attempt entity.** It already freezes `paperJson`, `responsesJson`, `resultJson`.
4. **No destructive migration ships without a data-preserving two-step plan** (add → backfill → enforce).
5. **Prisma migrations from day one** (baseline → every change reviewed). The current `db push --accept-data-loss` workflow is retired for all shared environments.
6. All timestamps are `timestamptz` (Prisma `DateTime`); all ids are `cuid()` strings, consistent with the existing schema.

## 2. Existing exam-relevant schema (verified — `prisma/schema.prisma`)

Reused unchanged (see 01 §4 for the full inventory):

| Table | Role in the unified system | Key columns / indexes |
|---|---|---|
| `Question` | Bank member. 39 existing columns incl. CBT delivery metadata (`responseType`, `correctOptions`, `numeric*`, `presentationType`, `passage/codeSnippet/tableMarkdown/imageUrl`), syllabus mapping (`paper`, `syllabusUnit`, `gateSection`), trust/provenance, `status`, `questionCode`/`fingerprint` uniques | 10 compound indexes incl. `[paper,responseType]`, `[paper,syllabusUnit]`, `[status,paper]`, `[gateSection]` |
| `QuestionTranslation` | Reviewed `hi` payload per question | `@@unique([questionId, language])` |
| `ExamAttempt` | CBT attempt: frozen `paperJson`, `responsesJson`, `resultJson` (`@db.Text`), server timing (`startedAt`, `expiresAt`, `durationSec`), lifecycle (`status`, `submittedAt`, `submittedReason`, `acknowledgedAt`), counters (`score`, `maxMarks`, `correct/incorrect/unanswered`, `penalty`, answered/marked/visited), candidate identity, position | `[userId,profileCode,status]`, `[status,expiresAt]`, `[userId,createdAt]` |
| `User` / `Account` / `Session` / `VerificationToken` / `UserProfile` | Identity (NextAuth v4) | `User.role: student\|admin` (values extended, see 10 §3) |
| `Subject`/`Unit`/`Topic` | Editorial content hierarchy (kept separate from official syllabus codes by design) | |
| `MockTest*`, `Attempt`, `PYQ`, `ExamCycle`, `PYQSource`, `ExamPaper` | Legacy systems — frozen, read-compatible, untouched | `ExamCycle` becomes dormant (no new seeds) |

## 3. New entity: `QuestionBank`

```prisma
model QuestionBank {
  id          String    @id @default(cuid())
  code        String    @unique // 'ugc-net-original' | 'gate-cs-original' | 'gate-da-original' | 'gate-general-aptitude'
  name        String
  family      String    // 'UGC_NET' | 'GATE' | future families
  subjectCode String?   // '87' (UGC CS), 'CS', 'DA', null for cross-subject banks (GA)
  description String    @default("")
  // Governance
  status      String    @default("active") // active | frozen | retired
  sourceType  String    @default("original") // original | licensed | imported | community
  ownerId     String?   // admin user id (accountable owner)
  metadata    Json?     // authoring standard version, license terms, coverage notes
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  questions   Question[]

  @@index([family, status])
  @@index([status, subjectCode])
}
```

- **`bankId = null` on `Question` means the legacy global pool** — the exact behaviour the CBT engine has today. No backfill is required for the system to function; the mapping script (`scripts/assign-banks.ts`, roadmap 1.3) populates banks in one audited UPDATE per rule.
- A question belongs to exactly one bank (banks are editorial/ownership containers, not tags). Cross-bank papers are expressed by a profile listing multiple `bankCodes`.

## 4. New entity: `ExamProfileRecord`

```prisma
model ExamProfileRecord {
  id            String   @id @default(cuid())
  code          String   // 'UGC-NET-DEC-2026' | 'GATE-CS-2027' | ...
  version       String   // semver '1.0.0'
  family        String   // 'UGC_NET' | 'GATE'
  status        String   @default("draft") // draft | published | retired
  subjectCode   String?
  examYear      Int
  session       String?
  // Effective window (same semantics as ExamProfileRegistry today)
  publishedAt   DateTime?
  effectiveFrom DateTime?
  effectiveTo   DateTime?
  supersedes    String?  // '<code>@<version>'
  // Content
  profileJson   Json     // full validated ExamProfile (Zod + semantic checks on write)
  checksum      String   // sha256(canonical profileJson) — integrity/audit
  source        String   @default("seed") // seed | admin
  createdById   String?  // admin user
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@unique([code, version])
  @@index([family, status])
  @@index([status, effectiveFrom, effectiveTo])
}
```

- **Resolution rule (mirrors `ExamProfileRegistry.resolve`):** newest version by semver, then `publishedAt`, within the effective window, `status = 'published'`.
- **Immutability:** a row with `status != 'draft'` can never be updated (enforced in the service layer + documented; a DB trigger is optional hardening).
- `ExamAttempt.profileCode + profileVersion` already reference `code + version` — referential linkage without a hard FK (frozen snapshots keep attempts independent of later profile edits).

## 5. New entity: `ExamAuditEvent` (auditability of all exam configurations)

```prisma
model ExamAuditEvent {
  id          String   @id @default(cuid())
  actorId     String   // User.id ('system' for seeds)
  actorRole   String
  action      String   // 'profile.publish' | 'profile.retire' | 'bank.assign' |
                        // 'question.publish' | 'question.reject' | 'attempt.abandon' |
                        // 'entitlement.grant' | 'embedtoken.issue' | ...
  entityType  String   // 'ExamProfileRecord' | 'QuestionBank' | 'Question' | 'ExamAttempt' | 'CandidateAccommodation'
  entityId    String
  payloadJson Json?    // before/after diff (keys only; never answer keys)
  ipHash     String?   // hashed client IP (10 §9)
  createdAt   DateTime @default(now())

  @@index([entityType, entityId, createdAt])
  @@index([actorId, createdAt])
  @@index([action, createdAt])
}
```

Append-only: no update/delete application paths; retention per 10 §9.

## 6. New entity: `CandidateAccommodation` (compensatory-time entitlements)

```prisma
model CandidateAccommodation {
  id            String   @id @default(cuid())
  userId        String   // User.id
  profileFamily String?  // null = applies to all families
  kind          String   // 'compensatory_time_pct' | 'compensatory_time_min' | 'scribe' | 'screen_reader'
  value         Float    // percent (e.g. 20) or minutes — interpretation by kind
  grantedById   String
  reason        String   @default("")
  status        String   @default("active") // active | revoked
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@index([userId, status])
  @@unique([userId, profileFamily, kind])
}
```

`startAttempt` computes `durationSec = profile.durationMinutes × (1 + pct/100) + minutes` from the candidate's **active** accommodations intersected with the profile's `accessibility.allowCompensatoryTime` flag (09 §5). Nothing is stored on the attempt beyond the computed `durationSec`/`expiresAt` (already-existing columns).

## 7. Modified entities (additive columns only)

| Table | New column | Type / default | Purpose |
|---|---|---|---|
| `Question` | `bankId String?` + relation + `@@index([bankId, status])` | nullable | Bank membership; null = legacy global pool |
| `ExamAttempt` | `responsesHash String?` | nullable | HMAC chain over `responsesJson` refreshed on each save (tamper evidence, 10 §5) |
| `ExamAttempt` | `integrityJson String? @db.Text` | nullable | Server-recorded integrity counters (blur/tab counts, heartbeat discontinuities) — audit-only |
| `ExamAttempt` | `accommodationApplied Json?` | nullable | Snapshot of accommodations used to compute `durationSec` (explains timing post-hoc) |
| `User` | none (role values extended: `student \| exam_admin \| admin`) | — | Value-set extension only; existing rows remain valid |

**Explicitly not added:** a second users table, a second questions table, a second attempts table, per-response event tables (ADR-4), or a normalized per-question-results table (resultJson + denormalized counters already serve history and analytics; revisit at >10⁵ attempts — §8).

## 8. Entity-relationship view (exam domain)

```mermaid
erDiagram
    QuestionBank ||--o{ Question : "contains (bankId, nullable)"
    Subject ||--o{ Unit : "editorial hierarchy"
    Unit ||--o{ Topic : ""
    Topic ||--o{ Question : "topicId (optional)"
    Question ||--o{ QuestionTranslation : "reviewed hi"
    Question ||--o{ MockTestQuestion : "legacy mocks"
    ExamProfileRecord ||..|| QuestionBank : "metadata.bankCodes (logical)"
    User ||--o{ ExamAttempt : "userId"
    ExamProfileRecord ||..o{ ExamAttempt : "profileCode+version (logical)"
    User ||--o{ CandidateAccommodation : "userId"
    ExamAttempt ||--|| ExamAttempt : "paperJson frozen snapshot"
    User ||--o{ ExamAuditEvent : "actorId"
    QuestionBank ||--o{ ExamAuditEvent : "entityId"

    Question {
        string id PK
        string questionCode UK "stable bank identity"
        string fingerprint UK "dedup"
        string bankId FK "nullable: legacy global pool"
        string responseType "single|multiple|numeric"
        string status "draft|review|published|archived"
        string paper "I|II"
        string syllabusUnit "P1-U01..P2-U10"
        string gateSection "general-aptitude|engineering-mathematics|computer-science|data-science-ai"
        json correctOptions "MSQ key"
        float numericAnswer "NAT key"
    }
    QuestionBank {
        string id PK
        string code UK "ugc-net-original"
        string family "UGC_NET|GATE"
        string subjectCode "87|CS|DA|null"
        string status "active|frozen|retired"
    }
    ExamProfileRecord {
        string id PK
        string code "GATE-CS-2027"
        string version "1.0.0"
        string status "draft|published|retired"
        json profileJson "validated ExamProfile"
        string checksum "sha256"
        string supersedes "code@version"
    }
    ExamAttempt {
        string id PK
        string userId "owner"
        string profileCode "frozen pattern"
        string profileVersion "frozen pattern"
        string status "in_progress|submitted|abandoned"
        datetime expiresAt "server clock authority"
        text paperJson "frozen snapshot incl. keys"
        text responsesJson "candidate responses"
        text resultJson "scored result"
        float score
        float maxMarks
        string responsesHash "HMAC chain (new)"
    }
    CandidateAccommodation {
        string id PK
        string userId FK
        string kind "compensatory_time_pct|..."
        float value
        string status "active|revoked"
    }
    ExamAuditEvent {
        string id PK
        string actorId
        string action "profile.publish"
        string entityType
        string entityId
        json payloadJson
    }
    User {
        string id PK
        string email UK
        string role "student|exam_admin|admin"
    }
```

Notes: `ExamAttempt ||--|| ExamAttempt : paperJson frozen snapshot` expresses that the paper lives *inside* the attempt row (self-contained), not a join. `||..||` dotted links are logical references (no FK), deliberately: attempts must survive profile/bank edits.

## 9. Migration strategy

1. **Baseline (roadmap 1.1):** `prisma migrate diff --from-empty --to-schema-datamodel` → `0_init` committed; production marked as baselined (`prisma migrate resolve --applied 0_init`). Staging restores from prod dump and replays to verify.
2. **Then every change:** `prisma migrate dev --name <change>`; reviewed SQL; forward-only (no down-migrations in shared environments).
3. **Order of CBT migrations:** (a) `create QuestionBank`; (b) `add Question.bankId` (+ index); (c) `add ExamProfileRecord`; (d) `add ExamAuditEvent`; (e) `add CandidateAccommodation`; (f) `add ExamAttempt.responsesHash/integrityJson/accommodationApplied`; (g) `add User.role value documentation` (no DDL — string column).
4. **Backfills** are separate, idempotent scripts run post-migration (`scripts/assign-banks.ts`, `scripts/sync-exam-profiles.ts`), each writing `ExamAuditEvent` rows.
5. **Rollback:** additive DDL is reverted by deployment rollback; data written in the interim remains (harmless — nullable columns unused by old code).
6. **Provider:** PostgreSQL only (ADR-9). The SQLite dev default in `.env.example` is documented as study-content-only and explicitly unsupported for CBT tables (`@db.Text` columns).

## 10. Query patterns and index coverage

| Query | Path | Index used |
|---|---|---|
| Load deliverable pool for profile | `Question.findMany({ status:'published', bankId ∈ profileBanks })` incl. topic/unit + reviewed translations | `[status, paper]` + `[bankId, status]` (new) + `topicId` |
| Availability counts | computed from the same pool in memory (current behaviour — pool ≤ ~10⁴ rows is fine) | same |
| One active attempt | `findFirst({ userId, profileCode, status:'in_progress' })` | `[userId, profileCode, status]` |
| History list | `findMany({ userId, orderBy: startedAt/createdAt desc })` with totals columns | `[userId, createdAt]` |
| Expiry sweep / resume checks | reads finalize on access (no cron needed); optional batch: `findMany({ status:'in_progress', expiresAt < now })` | `[status, expiresAt]` |
| Admin bank stats | group-by `bankId, status`; availability per profile | `[bankId, status]` |
| Profile resolution | `findMany({ code, status:'published' })` filtered in service (small set) | `@@unique[code, version]` + `[status, effectiveFrom, effectiveTo]` |
| Audit trail | `findMany({ entityType, entityId })` order by createdAt | `[entityType, entityId, createdAt]` |

## 11. Data isolation (tenant-safe, exam-safe)

- **Exam-safe:** every attempt query includes `userId`; the frozen snapshot isolates attempts from all later content/profile changes; cross-user access 404s (invariant 4 in 06 §4).
- **Tenant-safe (banks):** pool loading is intersected with the profile's banks; admins act on banks scoped by role (bank owner vs global admin — role matrix in 10 §3); embed hosts are constrained by token-scoped `profileCode` (never raw bank access).
- **PII minimization:** `ExamAttempt` stores candidate display name/roll only (already); `ipHash` is salted, not raw; `payloadJson` in audit events excludes answer keys and passwords.

## 12. Volume, retention and lifecycle

| Data | Growth | Retention |
|---|---|---|
| `ExamAttempt` (incl. 3 JSON docs ~30–150 KB each) | 10³–10⁴/year at target scale | Kept indefinitely (student history); JSON docs are bounded by paper size |
| `ExamAuditEvent` | low (admin actions) | ≥ 7 years (configuration auditability) |
| `CandidateAccommodation` | tiny | kept with user |
| Legacy tables | frozen | unchanged |

If `resultJson` analytics queries become hot, the escape hatch is a rollup table (`exam_attempt_stat`) populated on submit — decided only when measured need exists (ADR-10 discipline).
