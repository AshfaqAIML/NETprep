# 29 — Full-Length CBT Simulator (Prompt 17)

**Status:** Complete · **Verified:** 2026-12-15 · **Scope:** simulation mode over the production engine

Prompt 17 (from `CBT NET & GATE.pdf`, pp. 45–47) required a dedicated
simulation mode reproducing the authentic exam-centre experience: a
candidate welcome screen, examination instructions, exam pattern, time and
marks details, a system compatibility check and a start confirmation before
the paper; the authentic workspace during the paper; a review screen,
unanswered/marked counts, submission confirmation and automatic
finalization at expiry afterwards. Simulation profiles were fixed for UGC
NET (Paper I + II, 150 questions, 180 minutes, no negative marking) and
GATE CS / GATE DA (65 questions, 180 minutes, MCQ/MSQ/NAT), with two
governing constraints: CS Prep's own branding (never claiming to be an
official NTA or GATE environment) and — critically — **the simulator must
run on the same actual examination engine, session model, answer
persistence and evaluator as production mock exams**, not a disconnected
frontend demonstration.

---

## 1. What was built

### 1.1 Design: a pre-exam gate, not a parallel engine

The governing insight shaped the whole implementation: everything the
prompt asks for *during* and *after* the paper already exists in the
production engine (Prompts 5–8, 14–16), and the prompt explicitly forbids
duplicating it. The simulator is therefore a **mode wrapper**: it owns
everything that happens *before* "I am ready to begin", and then hands
control to the untouched engine via the single existing start endpoint.

| Prompt requirement | Where it lives |
| --- | --- |
| Candidate welcome screen | Simulator landing — greeting, CS Prep branding, intro, disclaimer (new `simulator-view.tsx`) |
| Examination instructions | Gate step 1, serving the profile's frozen `instructions` (unchanged text the mock-test flow uses) |
| Exam pattern | Gate step 2 — `simulatorPatternFacts` + the section table |
| Time and marks details | Gate step 3 — `simulatorTimeAndMarksFacts` + marking summary |
| System compatibility check | Gate step 4 — probe + decision table (new `system-check.ts`) |
| Confirmation before starting | Gate step 5 — checkbox gate; Start disabled until acknowledged |
| Authentic workspace, countdown, palette, navigation, saving, clear response, mark for review, section switching, formats, calculator, connection status, summary | The unchanged `exam-runner-view` (Prompts 5–7) |
| Review screen, unanswered/marked counts, submission confirmation | The unchanged runner summary + submission dialog, and `exam-result-view` (Prompt 8/16) |
| Automatic finalization at expiry | The unchanged Prompt 7 sweeper + `autoSubmitOnExpiry` |
| Same engine / session / persistence / evaluator | Start posts the profile code to the existing `POST /api/exams/attempts` — verified below |

### 1.2 Server module — `src/lib/cbt/simulator.ts`

- **Simulation profiles are the engine profiles.** The three full-length
  frozen profiles (`UGC-NET-DEC-2026`, `GATE-CS-2027`, `GATE-DA-2027`) are
  referenced, not cloned; every fact on a card (counts, duration, marks,
  formats, penalty) is derived from the profile object so cards cannot
  drift from the paper the engine assembles.
- **Fixed welcome + disclaimer.** `simulatorWelcome(name)` composes the
  greeting; `SIMULATOR_DISCLAIMER` is a versioned three-line text:
  CS Prep's own simulator, no NTA/UGC/IIT Madras/GATE affiliation, patterns
  from public documentation with CS Prep-authored questions.
- **Facts builders.** `simulatorPatternFacts` (examination, pattern
  provenance, per-format counts — degrading gracefully when the official
  pattern fixes marks not counts, per-paper breakdown, penalty policy,
  language, calculator) and `simulatorTimeAndMarksFacts` (session length,
  server clock, marks per correct answer, penalty, saving model, evaluator
  identity).
- **Gate rejection.** Only the three full-length codes are simulations:
  unknown codes and sectional practice profiles both raise
  `SIMULATOR_PROFILE_NOT_FOUND` — the simulator deliberately offers
  full-length papers only.
- **Availability passthrough.** `getCbtProfileDetail` (the same function
  the mock-test instructions screen consumes) supplies availability,
  requirement shortfalls and the active (resumable) attempt, so a start
  button is never shown for a paper that cannot be assembled, and an
  interrupted simulation offers "Resume".

### 1.3 API — `GET /api/exams/simulator`

| Call | Response |
| --- | --- |
| `GET /api/exams/simulator` | Welcome text + disclaimer + one card per profile (availability, active attempt) + candidate identity |
| `GET /api/exams/simulator?code=…` | The full gate payload: welcome, pattern facts, time-and-marks facts, instructions, and the ordinary engine `CbtProfileDetailResponse` |

Starting a simulation is **not** a new endpoint: the client posts
`{ profileCode }` to `POST /api/exams/attempts`, exactly as the mock-test
flow does — the engine cannot tell the difference, which is the point.

### 1.4 System compatibility check — `src/lib/cbt/system-check.ts`

Two layers, so the decision table is pure and unit-testable:

- `probeSystemChecks()` (browser) — viewport size, `navigator.onLine`,
  a cookie round-trip, `localStorage`/`sessionStorage` writability, CSS
  grid+flex support, and a server-clock comparison via the `Date` header of
  `HEAD /api/health` with round-trip midpoint correction.
- `evaluateSystemChecks(facts)` (pure) — the thresholds:

| Check | pass | warn | fail | blocking |
| --- | --- | --- | --- | --- |
| Viewport | ≥ 1024×600 | 700×500 – recommended | < 700×500 | **yes** |
| Connectivity | online | — | offline | **yes** |
| Cookies | enabled | — | blocked | **yes** |
| Storage | writable | — | blocked | **yes** |
| Server clock | \|skew\| ≤ 60 s | probing / probe failed / > 60 s skew | — | no (server owns the timer) |
| Browser layout | grid+flex | legacy | — | no |

Failures on blocking checks disable the Start button; warnings never do —
the countdown is server-controlled in every mode, so clock skew degrades
fidelity without breaking the attempt.

### 1.5 UI — `src/components/views/simulator-view.tsx`

- **Landing**: welcome header (candidate name + ID), intro, disclaimer
  panel, three profile cards (pattern stats, format and negative-marking
  badges, requirement bars on shortfall, "Resume in progress" for a live
  attempt), and a coverage list mapping every prompt phase to what the
  mode does.
- **Gate**: a five-step stepper (Instructions → Exam pattern → Time &
  marks → System check → Confirmation) with free navigation between
  completed steps, re-runnable checks, and a confirmation step that shows
  the paper totals, repeats the disclaimer, requires the acknowledgement
  checkbox, and refuses to start while a blocking check fails or the
  availability gate is closed.
- **Entry points**: new `cbt-simulator` view key in the header Practice
  group, a banner card on Mock Tests, and deep links
  (`navigate('cbt-simulator', { code })`). `CbtOriginView` gained
  `'cbt-simulator'` with a shared `cbtOriginLabel`, so every "Back to …"
  button inside the exam shell returns to the simulator when a simulation
  launched the flow.

## 2. Contract guarantees

| Guarantee | Enforcement |
| --- | --- |
| Same engine, session, persistence, evaluator | The simulator owns no start path; `api.startExam(code)` → the existing attempts endpoint. Verification D starts a simulation through `startAttempt` and walks the full save/submit/result/history path. |
| Full-length patterns, honestly derived | Cards and facts read the frozen profiles; requirement bars surface shortfalls instead of hiding them. |
| CS Prep branding, never official | Fixed disclaimer text on landing, gate and footer; unit + end-to-end checks assert every "official NTA" mention is a negation. |
| No new candidate accounts | The simulator reuses `getCbtIdentity()` — the same identity attempts, dashboard and history use. |
| Compatibility failures block | Start disabled on any failed required check, re-run on demand; pending probes keep the button disabled until the check settles. |
| Resume parity | A live simulation surfaces on the card and in the gate through the ordinary active-attempt machinery. |

## 3. Verification

```
bun test tests/unit/cbt-simulator.test.ts      # 14/14 (system-check table,
                                               #  profile derivation, branding)
bun test tests/unit/                           # 420 pass / 0 fail (with DB)
bun scripts/verify-cbt-simulator.ts           # 83/83 end-to-end
bun scripts/verify-cbt-dashboard.ts           # 79/79 (regression)
bun scripts/verify-cbt-flow.ts                # 82 passed (regression)
bun scripts/verify-cbt-interface.ts           # 42 passed (regression)
bun scripts/verify-cbt-session.ts             # 38 passed (regression)
bun scripts/verify-cbt-scoring.ts             # 182 passed (regression)
npx tsc --noEmit                               # src/ clean
npx eslint <changed files>                    # clean
bun run build                                  # compiled; /api/exams/simulator present
```

`verify-cbt-simulator.ts` pins five sections against the live database:
**(A)** the three full-length patterns with their exact facts (UGC: 150 Q /
180 min / 300 marks / no penalty / P1 50+P2 100; GATE CS & DA: 65 Q /
180 min / 100 marks / MCQ/MSQ/NAT / 1/3 penalty) and card↔engine equality;
**(B)** the gate payload (instructions, pattern facts, time-and-marks
facts, embedded engine detail) and rejections; **(C)** branding fidelity;
**(D)** same-engine identity — start → 150-question frozen paper →
save ×3 → submit → 300-mark evaluation → ordinary dashboard history row,
180-minute expiry window; **(E)** the system-check decision table
(19 assertions covering every threshold, blocking and pending state).

## 4. Not claimed

- The simulator does not fabricate exam-centre infrastructure: no
  biometric, photograph, admit card or locked-down kiosk; the compatibility
  check covers what a browser can honestly verify.
- The clock-sync check compares HTTP `Date` resolution (seconds); it warns
  about gross drift but never blocks, because the server owns the timer.
- No attempt is made to hide that this is CS Prep: the disclaimer is shown
  before every simulation and the footer repeats it inside the gate.
- Interface fidelity is anchored to the publicly documented patterns
  already frozen into the profiles (instruction lists, section structure,
  marking rules); CS Prep does not reproduce NTA/GATE proprietary screen
  assets.
- "During the exam" fidelity (workspace layout, palette, calculator,
  connection status, summary) is the verified Prompt 5–7 interface, reused
  as-is — this report claims no reimplementation of it.
