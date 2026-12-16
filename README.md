# NETPrep — Exam Preparation & Unified CBT Platform

**UGC NET (December 2026) · GATE Computer Science & IT (2027) · GATE Data Science & AI (2027)**

A production-ready, platform-independent full-stack application that combines **three products in one repository**:

| # | Pillar | What it is | Where |
|---|--------|------------|-------|
| 1 | **Study Platform** | A complete UGC NET preparation ecosystem — subjects and syllabus trees, rich notes, cheat sheets, a professional PDF book library, MCQ practice in four modes, previous-year questions, timed mock tests, a study planner, bookmarks, and a progress dashboard. | [`src/`](src/) · [`src/components/views/`](src/components/views) |
| 2 | **Unified CBT Examination System** | An exam-authentic computer-based testing engine built to the official NTA / IIT blueprints — frozen exam profiles, versioned question banks, an advanced exam builder, a full-length simulator (palette, calculator, autosave, multi-tab guard), server-authoritative marking and evaluation, candidate dashboards with result analytics, an AI-assisted adaptive practice engine, accessibility and compensatory-time support, super-administration dashboards, an annual maintenance workflow, and a portable integration SDK. | [`src/lib/cbt/`](src/lib/cbt/) · [`docs/cbt/`](docs/cbt/) · [`/cbt`](src/app/cbt/page.tsx) |
| 3 | **GATE CS & IT Study Course** | A textbook-quality course for the GATE 2027 CS & IT paper — 40 lesson documents, every one available in Markdown (online reading) and PDF (print/download), every number machine-verified before publication. | [`GATE CS & IT/`](GATE%20CS%20&%20IT/README.md) |

> **Independent.** This project has **zero dependency on any proprietary platform or SDK**. Clone it, fork it, deploy it anywhere — Vercel, Render, Cloudflare, Docker, or your own server.
>
> **Live site:** <https://netprep-sandy.vercel.app> · **Repository:** <https://github.com/AshfaqAIML/NETprep> · **License:** [MIT](LICENSE)

---

## Table of Contents

1. [Repository Navigation](#repository-navigation) — the map of every folder
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Quick Start](#quick-start)
5. [Environment Variables](#environment-variables)
6. [Question-Bank Pipeline](#question-bank-pipeline)
7. [Verification & Testing](#verification--testing)
8. [Deployment](#deployment)
9. [Project Status & Roadmap](#project-status--roadmap)
10. [Documentation Index](#documentation-index)
11. [License](#license)
12. [Let's Connect](#lets-connect)

---

## Repository Navigation

Everything in this repository, top to bottom. **Every folder has a README or an index document — you can navigate the whole project from this page.**

### Top-level directory map

```
NETprep/
├── GATE CS & IT/          # Pillar 3 — the complete GATE 2027 study course (11 subjects, 40 documents)
├── content/               # Authored question banks — the TypeScript source of truth for all three exams
├── docs/                  # Project documentation
│   └── cbt/               # The documentation library — architecture series 01–15, CBT build reports 16–38,
                          # operations guides, bank reports, QA evidence, exam profiles
├── src/                   # The Next.js application — views, API routes, and the CBT engine libraries
├── prisma/                # Database schema (60 models), migrations, and seed scripts
├── scripts/               # Bank import/publish/validate, verification harnesses, load tests, QA suite
├── tests/                 # Unit test suites (29 files, 562 tests)
├── packages/cbt-sdk/      # Portable CBT SDK for embedding NETPrep exams in third-party hosts
├── examples/              # Integration examples — CBT host page and websocket session guard
├── mini-services/         # Reserved for auxiliary services (currently a placeholder)
├── ugc-net-books-module/  # Standalone Books & Reading module (own README, config, install, integration docs)
├── BUUK/                  # Source PDF books ingested by the book library
├── public/                # Static assets — logo, icons, CBT diagrams, downloads
├── download/             # Generated deliverables from the build process
├── worklog.md             # The CBT development log — one entry per build task, fix and verification run
├── AGENTS.md              # Next.js agent rules (kept committed to keep the tree clean)
├── .env.example           # Complete environment-variable reference with comments
├── Dockerfile             # Multi-stage production image
├── docker-compose.yml     # App + PostgreSQL with health checks
├── Caddyfile              # Reverse-proxy sample
├── vercel.json            # Vercel config — nightly CBT finalization sweep cron
└── LICENSE                # MIT
```

### `GATE CS & IT/` — the study course

The course map lives at **[GATE CS & IT/README.md](GATE%20CS%20&%20IT/README.md)** — it contains the complete chapter index with one-line summaries of all 40 lessons, recommended study paths, and reading tips. Every subject folder below has its own README with its chapter table.

| Folder | Subject | Status | Lessons |
|--------|---------|:------:|---------|
| [00-Course-Guide](GATE%20CS%20&%20IT/00-Course-Guide/README.md) | The two anchor documents: the [verified official GATE 2027 syllabus](GATE%20CS%20&%20IT/00-Course-Guide/official-syllabus.md) and the [twelve-month curriculum blueprint](GATE%20CS%20&%20IT/00-Course-Guide/curriculum-blueprint.md) | Reference | 2 documents |
| [01-General-Aptitude](GATE%20CS%20&%20IT/01-General-Aptitude/README.md) | Verbal, quantitative (two parts) and analytical & spatial aptitude — the 15-mark common section | Complete | 4 chapters |
| [02-Engineering-Mathematics](GATE%20CS%20&%20IT/02-Engineering-Mathematics/README.md) | Logic, sets & relations, monoids & groups, graph theory, combinatorics, linear algebra, calculus, probability & statistics | Complete | 8 chapters |
| [03-Digital-Logic](GATE%20CS%20&%20IT/03-Digital-Logic/README.md) | Boolean algebra, minimisation, combinational & sequential circuits, computer arithmetic | Complete | 3 chapters |
| [04-Computer-Organisation-and-Architecture](GATE%20CS%20&%20IT/04-Computer-Organisation-and-Architecture/README.md) | Instructions, addressing modes, datapath & control, pipelining, memory hierarchy, I/O | Complete | 3 chapters |
| [05-Programming-and-Data-Structures](GATE%20CS%20&%20IT/05-Programming-and-Data-Structures/README.md) | C from first principles, recursion, pointers & memory, stacks through graphs | Complete | 8 chapters + 6 practice companions |
| [06-Algorithms](GATE%20CS%20&%20IT/06-Algorithms/README.md) | Complexity analysis, searching/sorting/hashing, greedy, divide-&-conquer, dynamic programming, graph algorithms, shortest paths | Complete | 6 chapters |
| [07-Theory-of-Computation](GATE%20CS%20&%20IT/07-Theory-of-Computation/README.md) | Automata, context-free languages, Turing machines, decidability | Planned | — |
| [08-Compiler-Design](GATE%20CS%20&%20IT/08-Compiler-Design/README.md) | Lexical analysis, LL/LR parsing, SDT, optimisation, data-flow analysis | Planned | — |
| [09-Operating-Systems](GATE%20CS%20&%20IT/09-Operating-Systems/README.md) | Processes & scheduling, synchronisation, deadlocks, virtual memory, file systems | Planned | — |
| [10-Databases](GATE%20CS%20&%20IT/10-Databases/README.md) | ER & relational models, SQL, normalisation, indexing, transactions | Planned | — |
| [11-Computer-Networks](GATE%20CS%20&%20IT/11-Computer-Networks/README.md) | OSI/TCP-IP stack, data link, routing, UDP/TCP, application protocols | Planned | — |

**Formats:** every lesson exists as `chNN-….md` for online reading and an identically named `.pdf` for print/download — 53 Markdown files (40 lessons + 12 subject READMEs + the course map) and 40 matching PDFs.

### `content/` — authored question banks

The TypeScript source of truth for every question, authored unit by unit and batch by batch, then imported and published into the database by the [pipeline](#question-bank-pipeline). Start with the [authoring guide](content/ugc-net/AUTHORING.md) and the [`_template.ts`](content/ugc-net/_template.ts).

| Folder | Exam | Contents | Published bank |
|--------|------|----------|----------------|
| [`content/ugc-net/paper-1/`](content/ugc-net/paper-1) | UGC NET Paper I | 10 units × difficulty batches (`uNN-bN.ts`) — 29 files | **764 questions published** across Paper I + II: 615 newly authored + 149 preserved legacy |
| [`content/ugc-net/paper-2/`](content/ugc-net/paper-2) | UGC NET Paper II (Computer Science) | 10 units × difficulty batches — 30 files | (same bank — unit-coded `P1-Uxx` / `P2-Uxx`) |
| [`content/gate-cs/`](content/gate-cs) | GATE CS & IT | 11 subject areas (`ga`, `em`, `dl`, `coa`, `pds`, `alg`, `toc`, `cd`, `os`, `db`, `cn`) + [manifest](content/gate-cs/manifest.ts) + [types](content/gate-cs/types.ts) | **120 original questions** — a 1.8× buffer over the official 65-question / 100-mark / 180-minute paper |
| [`content/gate-da/`](content/gate-da) | GATE Data Science & AI | 7 sections (`ps`, `la`, `co`, `pda`, `dbw`, `ai`, `ml`) + [manifest](content/gate-da/manifest.ts) + [types](content/gate-da/types.ts) | **98 questions** — 67 MCQ · 14 MSQ · 17 NAT, each with a cited source-register entry |

Bank health evidence lives in [docs/cbt/ugc-bank-reports/](docs/cbt/ugc-bank-reports), [docs/cbt/gate-cs-bank-reports/](docs/cbt/gate-cs-bank-reports) and [docs/cbt/gate-da-bank-reports/](docs/cbt/gate-da-bank-reports) — coverage, validation and source registers for each bank.

### `docs/cbt/` — the documentation library

**Architecture & design series (01–15)** — the system design record, written before the CBT build started:

| Doc | Title | Doc | Title |
|-----|-------|-----|-------|
| [01](docs/cbt/01-repository-audit.md) | Repository audit | [09](docs/cbt/09-exam-profile-specification.md) | Exam profile specification |
| [02](docs/cbt/02-existing-exam-capabilities.md) | Existing exam capabilities | [10](docs/cbt/10-security-architecture.md) | Security architecture |
| [03](docs/cbt/03-gap-analysis.md) | Gap analysis | [11](docs/cbt/11-deployment-architecture.md) | Deployment architecture |
| [04](docs/cbt/04-integration-architecture.md) | Integration architecture | [12](docs/cbt/12-official-exam-blueprints.md) | Official exam blueprints |
| [05](docs/cbt/05-implementation-roadmap.md) | Implementation roadmap | [13](docs/cbt/13-exam-rule-verification-register.md) | Exam rule verification register |
| [06](docs/cbt/06-system-architecture.md) | System architecture | [14](docs/cbt/14-syllabus-taxonomy.md) | Syllabus taxonomy |
| [07](docs/cbt/07-database-design.md) | Database design | [15](docs/cbt/15-exam-profile-data-dictionary.md) | Exam profile data dictionary |
| [08](docs/cbt/08-api-contracts.md) | API contracts | | |

**CBT build reports (16–38)** — one report per delivered build stage, each with its design, implementation and verification evidence:

| Report | Stage | Report | Stage |
|--------|-------|--------|-------|
| [16](docs/cbt/16-cbt-data-foundation.md) | CBT data foundation | [28](docs/cbt/28-result-analytics.md) | Result analytics |
| [17](docs/cbt/17-exam-configuration-engine.md) | Exam configuration engine | [29](docs/cbt/29-cbt-simulator.md) | Full-length CBT simulator |
| [18](docs/cbt/18-cbt-candidate-interface.md) | Candidate interface | [30](docs/cbt/30-portable-package.md) | Portable package & SDK |
| [19](docs/cbt/19-cbt-session-lifecycle.md) | Session lifecycle | [31](docs/cbt/31-security-hardening.md) | Security hardening |
| [20](docs/cbt/20-cbt-marking-evaluation.md) | Marking & evaluation | [32](docs/cbt/32-performance-reliability.md) | Performance & reliability |
| [21](docs/cbt/21-question-bank-administration.md) | Question-bank administration | [33](docs/cbt/33-admin-dashboard.md) | CBT admin dashboard |
| [22](docs/cbt/22-ugc-net-question-banks.md) | UGC NET question banks | [34](docs/cbt/34-accessibility-inclusive-design.md) | Accessibility & inclusive design |
| [23](docs/cbt/23-gate-cs-question-banks.md) | GATE CS question banks | [35](docs/cbt/35-comprehensive-acceptance-testing.md) | Comprehensive acceptance testing |
| [24](docs/cbt/24-gate-da-question-banks.md) | GATE DA question banks | [36](docs/cbt/36-production-release-integration.md) | Production release & integration |
| [25](docs/cbt/25-question-bank-expansion.md) | Question-bank expansion | [37](docs/cbt/37-adaptive-practice-engine.md) | Adaptive practice engine |
| [26](docs/cbt/26-exam-builder.md) | Advanced exam builder | [38](docs/cbt/38-annual-maintenance.md) | Annual maintenance |
| [27](docs/cbt/27-candidate-dashboard.md) | Candidate dashboard | [39](docs/cbt/39-live-schema-heal.md) | Live deployment schema heal |

**Operations guides** — how to run the system day to day:

| Guide | Audience |
|-------|----------|
| [CANDIDATE-GUIDE.md](docs/cbt/CANDIDATE-GUIDE.md) | Exam candidates — how to register, take and review an exam |
| [ADMIN-GUIDE.md](docs/cbt/ADMIN-GUIDE.md) | Exam staff — exam builder, review queues, dashboards |
| [QUESTION-BANK-GUIDE.md](docs/cbt/QUESTION-BANK-GUIDE.md) | Question authors — authoring, verification, publication |
| [API-REFERENCE.md](docs/cbt/API-REFERENCE.md) | Integrators — the CBT v1 API contract |
| [PRODUCTION-DEPLOYMENT.md](docs/cbt/PRODUCTION-DEPLOYMENT.md) | Operators — deploying to production safely |
| [STANDALONE-DEPLOYMENT.md](docs/cbt/STANDALONE-DEPLOYMENT.md) | Operators — standalone/embedded deployments |
| [NETPREP-INTEGRATION.md](docs/cbt/NETPREP-INTEGRATION.md) | Integrators — wiring the CBT module into an existing site |

**Evidence & reference data:**

| Folder | Contents |
|--------|----------|
| [docs/cbt/profiles/](docs/cbt/profiles) | The three frozen exam profiles — [ugc-net-dec-2026](docs/cbt/profiles/ugc-net-dec-2026.profile.json), [gate-cs-2027](docs/cbt/profiles/gate-cs-2027.profile.json), [gate-da-2027](docs/cbt/profiles/gate-da-2027.profile.json) — plus the blueprint validator |
| [docs/cbt/ugc-bank-reports/](docs/cbt/ugc-bank-reports) · [gate-cs-bank-reports/](docs/cbt/gate-cs-bank-reports) · [gate-da-bank-reports/](docs/cbt/gate-da-bank-reports) | Coverage, validation and source-register reports for each question bank |
| [docs/cbt/performance-reports/](docs/cbt/performance-reports) | Load-test results at 100 / 500 / 1000 / 5000 concurrent users, DB optimization audit, chaos-reliability drill results |
| [docs/cbt/qa/](docs/cbt/qa) | Acceptance evidence — functional test report, scoring verification, security audit, responsive audit, release readiness, and end-to-end screenshots |

### `src/` — the application

| Path | Contents |
|------|----------|
| [`src/app/page.tsx`](src/app/page.tsx) | The single-page application entry — client-side view switching for the study platform |
| [`src/app/cbt/`](src/app/cbt/page.tsx) | Canonical CBT entry routes: [`/cbt/ugc-net`](src/app/cbt/ugc-net/page.tsx) · [`/cbt/gate/cs`](src/app/cbt/gate/cs/page.tsx) · [`/cbt/gate/da`](src/app/cbt/gate/da/page.tsx) · exam instructions & registration · session runner · result pages |
| [`src/app/api/`](src/app/api) | 30 API route groups for the study platform (subjects, notes, books, practice, pyqs, mock-tests, dashboard, planner, search, auth, …) |
| [`src/app/api/cbt/v1/`](src/app/api/cbt/v1) | The public CBT API — `exams`, `sessions`, `results`, `history`, `auth/demo-assertion`, `embed` — plus admin (`questions`, `maintenance`) under [admin/](src/app/api/cbt/v1/admin) |
| [`src/app/api/cbt/ops/`](src/app/api/cbt/ops) | Operations endpoints — `health` and `metrics` |
| [`src/app/api/cron/cbt-sweep/`](src/app/api/cron) | The nightly automatic-finalization sweeper (scheduled in `vercel.json`) |
| [`src/components/views/`](src/components/views) | 46 view components — home, exam dashboard, runner, results, analytics, admin, books, practice, planner, … |
| [`src/lib/cbt/`](src/lib/cbt) | The CBT engine — 38 modules: attempt integrity, paper builder, question pool, session sync, calculator engine, marking schemas, result analytics, dashboard analytics, adaptive engine ([adaptive/](src/lib/cbt/adaptive)), maintenance ([maintenance/](src/lib/cbt/maintenance)), and more |
| [`src/lib/exam/`](src/lib/exam) | Exam profiles, blueprints, paper assembly and the scoring engine — see its [README](src/lib/exam/README.md) |
| [`src/lib/exam-builder/`](src/lib/exam-builder) | The advanced exam builder — allocation, blueprint derivation, managed exams, release policy |
| [`src/lib/qbank/`](src/lib/qbank) | Question-bank services — repository, fingerprints, interchange, verification, spreadsheet import, expansion pipeline, admin auth |
| [`src/lib/auth/`](src/lib/auth) | NextAuth v4 — credentials (email + password), optional Google/GitHub OAuth, rate-limited login, security audit trail, admin allowlist |
| [`src/lib/services/`](src/lib/services) | Provider adapters — storage (local/S3), email (none/SMTP/Resend), AI (none/OpenAI/Anthropic/Google), search (postgres/Meilisearch/Typesense) |
| [`src/lib/security/`](src/lib/security) | Rate limiting, cookies, audit logging |

### Database, tooling and support folders

| Path | Contents |
|------|----------|
| [`prisma/schema.prisma`](prisma/schema.prisma) | 60 Prisma models covering both the study platform and the CBT system |
| [`prisma/migrations/`](prisma/migrations) | 10 versioned migrations (baseline `0_init` through the adaptive practice engine) |
| [`prisma/seed.ts`](prisma/seed.ts) | Study-platform seed; specialised seeds for PYQs (`seed-pyqs-expanded.ts`), CS exam info, PYQ sources |
| [`scripts/`](scripts) | Bank pipeline: `import-*-bank.ts` / `publish-*-bank.ts` / `validate-*-bank.ts` per exam; `sync-exam-profiles.ts`, `assign-banks.ts`, `seed-cbt-content.ts`, `sweep-expired-attempts.ts`, `promote-admin.ts`, `books-importer.ts`; ~20 `verify-*.ts` harnesses; [`loadtest/`](scripts/loadtest), [`worker/`](scripts/worker), [`qa/`](scripts/qa) |
| [`tests/unit/`](tests/unit) | 29 unit-test files — 562 tests covering scoring, sessions, security, simulators, banks, maintenance, adaptive engine, … |
| [`packages/cbt-sdk/`](packages/cbt-sdk) | The portable CBT SDK ([README](packages/cbt-sdk/README.md)) for embedding NETPrep exams in third-party hosts |
| [`examples/`](examples) | [`cbt-host`](examples/cbt-host/index.html) — a static HTML host example; [`websocket`](examples/websocket/server.ts) — multi-tab session-guard example |
| [`ugc-net-books-module/`](ugc-net-books-module/README.md) | The standalone Books & Reading module — [configuration](ugc-net-books-module/CONFIGURATION.md), [installation](ugc-net-books-module/INSTALLATION.md), [integration](ugc-net-books-module/INTEGRATION.md), [troubleshooting](ugc-net-books-module/TROUBLESHOOTING.md) |
| [`BUUK/`](BUUK) | The source PDF books ingested into the library (Paper I, Paper II syllabus, Paper II part 1) |
| [`public/`](public) | Logo, icons, robots.txt, CBT diagrams ([`public/cbt/`](public/cbt)) |
| [`worklog.md`](worklog.md) | The complete build log — every CBT task, fix and verification run; the course work is documented in its own READMEs |
| [`.env.example`](.env.example) | Every environment variable with inline comments |

---

## Features

### Study platform (UGC NET)

| Feature | Description |
|---------|-------------|
| **Home** | Multi-exam positioning (UGC NET · GATE CS & IT · GATE DS & AI), search bar, quick-access cards, popular subjects, progress snapshot |
| **Subjects & syllabus** | Full syllabus trees (units → topics), per-topic progress tracking, recommended books and notes |
| **Notes & cheat sheets** | Rich markdown notes with tables, formulas and exam tips; concise revision sheets |
| **Book library** | Professional PDF reader with highlights, notes, bookmarks, reading progress and history — [module docs](ugc-net-books-module/README.md) |
| **MCQ practice** | 4 modes — immediate feedback, exam (delayed), revision (wrong answers), weak areas |
| **PYQs** | Previous-year questions grouped by year with explanations and source citations |
| **Mock tests** | Timed tests with question palette, mark-for-review, submit confirmation, topic-wise breakdown |
| **Dashboard & planner** | Progress rings, activity charts, today's plan, weak-area identification, week/day task views |
| **Bookmarks, articles, FAQ** | Organised bookmark folders, strategy articles, grouped FAQs |
| **Global search** | Cmd+K modal across notes, books, cheat sheets, questions, subjects and articles |

### CBT examination system

| Feature | Description |
|---------|-------------|
| **Frozen exam profiles** | Three official blueprints — UGC NET Dec 2026 (Paper I + II), GATE CS & IT 2027, GATE DA 2027 — versioned and immutable once published |
| **Advanced exam builder** | Unit allocation, difficulty spread, sections, navigation rules, versioned marking schemes, release policy gating |
| **Exam-authentic runner** | Question palette, mark-for-review, section navigation, virtual scientific calculator, live timer, per-save autosave acknowledgements, multi-tab session guard, keyboard shortcuts, display settings |
| **Server-authoritative scoring** | Versioned marking & evaluation engine — negative marking, MSQ partial marking, dropped-question policy, response integrity chain |
| **Candidate dashboard** | Programme-grouped exam cards, resumable attempts, saved registrations, upcoming exams, full attempt history from frozen result snapshots |
| **Result analytics** | Scorecard, section/unit/topic breakdown, per-question review with outcome tagging, time-management analytics, score trends, revision recommendations |
| **Adaptive practice** | AI-assisted engine that targets weak areas with graded sessions and explanations |
| **Accessibility** | Inclusive design — font size, contrast themes, screen-reader support, authorized compensatory time |
| **Security** | Hardened sessions (HttpOnly/Secure cookies), per-account login rate limiting, security audit log, same-origin guards, staff role permissions |
| **Reliability** | Job queue with worker, automatic finalization sweeper (nightly cron), crash recovery, load-tested to 5,000 concurrent users with chaos-drill evidence |
| **Administration** | Question-bank review queues, defect reports, coverage matrix, expansion pipeline, incidents & metrics dashboard |
| **Annual maintenance** | The full yearly cycle — source review, change detection, question migration with rollback, result revisions, exam archive, yearly reports — [workflow](docs/cbt/38-annual-maintenance.md) |
| **Portability** | CBT v1 API + [SDK](packages/cbt-sdk/README.md) + embed routes for third-party hosts |

### Technical

| Feature | Description |
|---------|-------------|
| **Dark mode** | Light/Dark/System with next-themes |
| **Responsive** | Mobile-first, from 320px to large desktops |
| **SEO** | Metadata, sitemap.xml, robots.txt, Open Graph |
| **Health checks** | `/api/health` and `/api/cbt/ops/health` with database, storage and service status |
| **Provider adapters** | Storage (local/S3), email (none/SMTP/Resend), AI (none/OpenAI/Anthropic/Google), search (postgres/Meilisearch/Typesense) — switch by env var, zero code changes |
| **Docker** | Multi-stage Dockerfile, docker-compose with PostgreSQL, health checks |

---

## Technology Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Framework | Next.js 16 (App Router) | Industry-standard React framework |
| Language | TypeScript 5 | Strict typing end to end |
| Styling | Tailwind CSS 4 + shadcn/ui | Source-code component ownership |
| Database | SQLite (dev) / **PostgreSQL (production — required for the CBT system)** | Prisma ORM makes switching trivial |
| ORM | Prisma 6 | 60 models, versioned migrations |
| State | Zustand | Lightweight client state |
| Charts | Recharts | Dashboard and analytics visualisations |
| Animation | Framer Motion | Subtle, purposeful animations |
| Markdown | react-markdown + remark-gfm | Notes, articles, chapter rendering |
| Auth | NextAuth v4 | Credentials + optional Google/GitHub, rate-limited, audited |
| Icons | Lucide React | Open-source icon set |

**No proprietary platform SDKs. No vendor lock-in.**

---

## Quick Start

### Requirements

- **Node.js 18+** and npm — **Bun 1.0+** is also required by the test, seed and verification scripts (`package.json` invokes `bun` directly)
- PostgreSQL for the full CBT system (SQLite works for the study platform only)

### A. Study platform only (SQLite, zero config)

```bash
# 1. Clone and install
git clone https://github.com/AshfaqAIML/NETprep.git
cd NETprep
npm install          # or: bun install

# 2. Configure
cp .env.example .env         # defaults work for local dev
# set AUTH_SECRET, e.g.: openssl rand -base64 32

# 3. Database
npm run db:push      # create tables
npm run db:seed      # populate study content

# 4. Run
npm run dev          # or: bun run dev
```

Open **http://localhost:3000** — the study platform is ready.

### B. Full CBT system (PostgreSQL)

```bash
# 1. Point .env at PostgreSQL
#    DATABASE_URL=postgresql://user:pass@host:5432/netprep?schema=public
#    (switch prisma/schema.prisma datasource provider to "postgresql")

# 2. Schema + study content
npm run db:push
npm run db:seed
npm run db:seed:pyqs:expanded
npm run db:seed:cs-exam

# 3. Publish the three exam profiles
npm run cbt:sync-profiles

# 4. Import and publish each question bank (editorial approval pipeline)
bun scripts/import-ugc-bank.ts     && bun scripts/publish-ugc-bank.ts
bun scripts/import-gate-cs-bank.ts && bun scripts/publish-gate-cs-bank.ts
bun scripts/import-gate-da-bank.ts && bun scripts/publish-gate-da-bank.ts

# 5. Wire banks to profiles and seed CBT content
bun scripts/seed-cbt-content.ts
npm run cbt:assign-banks

# 6. Verify the whole system
npm run exam:verify:cbt
npm run exam:verify:flow
npm test
```

The CBT examination centre is then live at **http://localhost:3000/cbt**.

---

## Environment Variables

All configuration is environment-based — see [`.env.example`](.env.example) for the complete annotated list.

```env
# Required
DATABASE_URL=file:./db/custom.db      # SQLite, or a PostgreSQL URL for the CBT system
AUTH_SECRET=your-random-secret        # openssl rand -base64 32

# Optional (every feature fails gracefully when unset)
NEXT_PUBLIC_APP_URL=http://localhost:3000
STORAGE_PROVIDER=local                # or "s3" (S3/R2/MinIO/B2)
EMAIL_PROVIDER=none                   # or "smtp", "resend"
AI_PROVIDER=none                       # or "openai", "anthropic", "google"
SEARCH_PROVIDER=postgres              # or "meilisearch", "typesense"
GOOGLE_CLIENT_ID=                     # enables Google OAuth at sign-in
GITHUB_CLIENT_ID=                      # enables GitHub OAuth at sign-in
ADMIN_EMAILS=                          # staff allowlist for admin dashboards
```

**Optional features degrade gracefully** — if email/AI/storage/search isn't configured, the app still runs and those features return "not configured".

---

## Question-Bank Pipeline

Questions flow from authored TypeScript to frozen exam papers through an audited pipeline:

```
content/ (authored .ts files)
   │  bun scripts/import-{ugc-net|gate-cs|gate-da}-bank.ts
   ▼
staging (DB) ── executable verification harness per question
   │  bun scripts/publish-*-bank.ts        ← staff approval, re-verifies before publishing
   ▼
published question banks ── npm run cbt:assign-banks ──▶ exam profiles ──▶ frozen papers
```

Every stage is idempotent and leaves an audit trail; every published question carries a fingerprint and verification evidence. Bank health is reported in the [bank reports](docs/cbt/ugc-bank-reports/coverage-report.md), and the whole editorial workflow is documented in the [QUESTION-BANK-GUIDE](docs/cbt/QUESTION-BANK-GUIDE.md).

---

## Verification & Testing

| Command | What it checks |
|---------|----------------|
| `npm test` | 562 unit tests across 29 suites — scoring, sessions, security, simulators, banks, maintenance, adaptive engine |
| `npm run lint` and `bunx tsc --noEmit` | Lint + strict type check |
| `npm run exam:verify:cbt` | Question-bank content integrity |
| `npm run exam:verify:flow` | End-to-end candidate flow |
| `npm run exam:verify:interface` | Candidate interface contract |
| `npm run exam:verify:session` | Session lifecycle |
| `npm run exam:verify:scoring` | Marking & evaluation engine |
| `npm run exam:verify:resilience` | Crash recovery and finalization |
| `npm run exam:verify:admin-dashboard` | Administration dashboard |
| `npm run exam:verify:accessibility` | Accessibility conformance |
| `npm run exam:verify:adaptive` | Adaptive practice engine |
| `npm run exam:verify:maintenance` | Annual maintenance workflow (79 checks) |
| `npm run exam:verify:production` | Production integration gate |
| `npm run qa:acceptance` | The full acceptance suite — static gates, A/B gates, migration, build, load, chaos |
| `npm run cbt:loadtest` / `npm run cbt:chaos` | Load test and chaos drill (results in [docs/cbt/performance-reports/](docs/cbt/performance-reports)) |

---

## Deployment

**Vercel (primary, zero-config).** The production deployment runs on Vercel from `main` — every push deploys automatically, and [`vercel.json`](vercel.json) schedules the nightly CBT finalization sweep at 03:00 UTC. Set `DATABASE_URL` (PostgreSQL — Neon/Supabase/Vercel Postgres), `AUTH_SECRET` and `NEXT_PUBLIC_APP_URL`; run the bank pipeline once against the production database. Full runbook: [PRODUCTION-DEPLOYMENT.md](docs/cbt/PRODUCTION-DEPLOYMENT.md).

**Docker.** `docker compose up -d` starts the app plus PostgreSQL with health checks. Multi-stage `Dockerfile` produces a minimal standalone image with a `/api/health` check.

**Render / Cloudflare / any VPS.** Standard `npm run build` + `npm run start` (Next.js standalone output). Reverse-proxy notes and an Nginx sample are in [STANDALONE-DEPLOYMENT.md](docs/cbt/STANDALONE-DEPLOYMENT.md); a Caddy sample is in the [`Caddyfile`](Caddyfile).

**Switching hosting or providers is a deployment-config change, never a code change** — see the provider-adapter table in [`.env.example`](.env.example).

---

## Project Status & Roadmap

| Track | Status |
|-------|--------|
| Study platform | **Live in production** — subjects, notes, books, practice, PYQs, mock tests, planner, dashboard |
| CBT examination system | **Complete** — all 26 build stages delivered, verified and deployed; reports [16–38](docs/cbt/16-cbt-data-foundation.md) document every stage |
| Question banks | **764 UGC NET · 120 GATE CS · 98 GATE DA** questions published with verification evidence; expansion pipeline ready for growth |
| GATE CS & IT course | **8 of 11 subjects complete** (58 documents, 56 of 71 official syllabus topics); Computer Networks finished (7 chapters); in production: Databases, Operating Systems, and Compiler Design (separate track) |
| Annual maintenance | The yearly exam-update cycle is operational — see [report 38](docs/cbt/38-annual-maintenance.md) |

---

## Documentation Index

| If you want to… | Read |
|-----------------|------|
| Take an exam as a candidate | [Candidate guide](docs/cbt/CANDIDATE-GUIDE.md) |
| Run exams as staff / admin | [Admin guide](docs/cbt/ADMIN-GUIDE.md) |
| Author or review questions | [Question-bank guide](docs/cbt/QUESTION-BANK-GUIDE.md) and the [authoring template](content/ugc-net/AUTHORING.md) |
| Integrate NETPrep exams elsewhere | [API reference](docs/cbt/API-REFERENCE.md) · [SDK](packages/cbt-sdk/README.md) · [host example](examples/cbt-host/index.html) |
| Deploy to production | [Production deployment](docs/cbt/PRODUCTION-DEPLOYMENT.md) · [standalone deployment](docs/cbt/STANDALONE-DEPLOYMENT.md) |
| Understand the architecture | [System architecture](docs/cbt/06-system-architecture.md) · [database design](docs/cbt/07-database-design.md) · [API contracts](docs/cbt/08-api-contracts.md) |
| Study the GATE CS & IT course | [Course map](GATE%20CS%20&%20IT/README.md) · [official syllabus](GATE%20CS%20&%20IT/00-Course-Guide/official-syllabus.md) · [curriculum blueprint](GATE%20CS%20&%20IT/00-Course-Guide/curriculum-blueprint.md) |
| Review the build history | The numbered reports [01–15](docs/cbt/01-repository-audit.md) and [16–38](docs/cbt/16-cbt-data-foundation.md), or the raw [worklog](worklog.md) |

---

## License

MIT License — see [LICENSE](LICENSE).

NETPrep is an independent educational platform and is **not affiliated with, endorsed by, or sponsored by** the National Testing Agency (NTA), the University Grants Commission (UGC), the Indian Institute of Science (IISc), or any government body. "UGC NET" and "GATE" are public examination names; all references are for educational purposes only.

---

## Let's Connect

**Ishfaq Dar — Data Analyst, AI Engineer & Developer**

Email: [dar1.ishfaq36@gmail.com](mailto:dar1.ishfaq36@gmail.com) · LinkedIn: [Ishfaq Dar](https://www.linkedin.com/in/ishfaq-dar-aaa277240/) · GitHub: [AshfaqAIML](https://github.com/AshfaqAIML) · Portfolio: [AI & ML Portfolio](https://ai-and-ml-portfolio.vercel.app/)
