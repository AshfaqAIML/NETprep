# 18 — CBT Candidate Interface (Prompt 6)

**Status:** implemented and verified on 2026-12-12 against live PostgreSQL 17.5.
**Commits:** `593eb8b`, `bef4630`, `2d85e66`, `97382cd` (+ this document).
**Scope:** the candidate-facing examination interface — the runner, the pre-exam instructions, the on-screen calculator, and the display adjustments — made fully configuration-driven, plus the server-side enforcement of the navigation rules that the interface promises.

The governing constraint of Prompt 5 — *"Do not place exam-specific conditions throughout the application. All rules must be accessed through the configuration engine"* — is extended to the interface layer: **no `family === …` / `code === …` branch exists anywhere in the candidate interface.** UGC NET and GATE differ only through the frozen configuration of the paper being taken.

---

## 1. What was delivered

| # | Capability | Register rules | Where |
|---|---|---|---|
| 1 | Interface configuration frozen into the paper snapshot and delivered with the sanitized paper | UG-18…26, GC-13, GC-14 | `paper-builder.ts`, `types.ts`, `attempt.ts` |
| 2 | Server-side navigation enforcement in `saveAttempt` (answer locking, review-marking prohibition, forward-only, section switching, sequential locking) | UG-18…23 | `attempt.ts`, `navigation.ts` |
| 3 | Config-driven runner: palette / section tabs / Previous / Mark for Review / Clear Response render only when the configuration allows them | UG-18…26 | `exam-runner-view.tsx`, `palette.tsx` |
| 4 | Five response states with official semantics (Not Visited / Not Answered / Answered / Marked for Review / Answered & Marked) — re-verified end-to-end | UG-18…26 | `status.ts` (existing), verification suite |
| 5 | Virtual scientific calculator, mouse-driven, rendered only for `calculator: 'virtual'` papers | GC-14 | `calculator-engine.ts`, `calculator.tsx` |
| 6 | Display settings: A− / A+ question-text scaling and a high-contrast scheme, gated by the accessibility policy | accessibility config | `display-settings.ts(x)`, `globals.css` |
| 7 | In-exam access to the profile instructions (frozen with the paper) | — | `exam-runner-view.tsx` |
| 8 | Expiry semantics per configuration: auto-submit (default) vs manual confirmation at timer zero | UG-26, GC auto-termination | `attempt.ts`, runner expiry dialog |
| 9 | Pre-exam instructions whose every navigation claim derives from the profile configuration | UG-18…26 | `exam-instructions-view.tsx` |
| 10 | Mobile layout hardening: sticky action bar, responsive palette, full-width calculator | — | runner + calculator components |

## 2. Architecture: the configuration is frozen with the paper

When an attempt starts, `buildCbtPaperFromAssignments` freezes a client-safe **`navigation` block** plus the profile's **`instructions`** into the paper snapshot:

```
navigation: {
  allowBackwardNavigation, allowSectionSwitching, allowReviewMarking,
  allowAnswerChange, autoSubmitOnExpiry, sectionLocking,
  showQuestionPalette, showSectionTimer, questionOrder, optionOrder,
  calculator,
  display: { fontScaling, highContrast }   // from the accessibility policy
}
```

Design decisions, in order of importance:

1. **Immutability follows the attempt.** The interface rules a candidate experiences are the rules frozen at start; a later profile version can never retroactively change a live or stored attempt. This is the same lineage discipline as Prompt 4/5 profile versioning.
2. **Client-safe.** The block contains no answer material, so `sanitizePaper` delivers it verbatim to the browser. Invariant 1 (06 §4 — the live paper never leaks keys) is re-verified with the new fields present.
3. **Server-enforced.** The same values gate `saveAttempt`. The client gate exists so the interface is honest; the server gate is the authority (a modified client cannot bypass it).
4. **Backwards compatible.** Snapshots stored before Prompt 6 carry no block and resolve to fully permissive defaults (`DEFAULT_NAVIGATION`) — every shipped profile today is permissive, so no live behaviour changes; the machinery is exercised and verified through synthetic restrictive snapshots (§5).

## 3. Server-side enforcement (`src/lib/cbt/navigation.ts` + `saveAttempt`)

All decisions run through pure functions (`canNavigateToQuestion`, `canChangeAnswer`, `canMarkForReview`) shared conceptually by client and server, so the interface and the API can never disagree about the rules.

| Configuration | Server behaviour (409 `NAVIGATION_RESTRICTED`) | Interface behaviour |
|---|---|---|
| `allowAnswerChange: false` | A patch that changes already-saved answer material is rejected. **Identical re-sends and flag/time-only patches stay allowed** — the autosave loop must never fail under a locked configuration. | The answered question's options and Clear Response are disabled with an explanatory notice. |
| `allowReviewMarking: false` | `markedForReview: true` patches are rejected (explicit unmarking stays allowed). | Mark-for-Review buttons do not render. |
| `allowBackwardNavigation: false` | Position patches to an earlier question (by paper order) are rejected. | Previous button hidden; earlier palette entries visible but disabled. |
| `allowSectionSwitching: false` | Cross-section position patches are rejected. | Section tabs hidden; palette lists only the current section. |
| `sectionLocking: 'sequential'` | Position patches to a lower-order section are rejected. | Earlier sections show lock icons and are non-clickable. |
| `autoSubmitOnExpiry: false` | The server clock still ends the examination (saves become no-ops, remaining reads zero), but the attempt stays `in_progress` until the candidate submits; `submitAttempt` then finalizes with reason `timer_expired`. | The expiry dialog asks the candidate to confirm the final submission instead of auto-submitting. |

New error code `NAVIGATION_RESTRICTED` (409) is additive to the E5 error catalogue (08 §1); the first-party request/response shapes are unchanged (E1–E8 frozen).

## 4. The five response states (rule mapping)

The palette and counters implement the official answer-state machine, verified end-to-end in §5:

| State | Palette colour | Semantics (register citation) |
|---|---|---|
| Not Visited | white | no interaction recorded (UG-18) |
| Not Answered | red | visited without a saved answer (UG-19) |
| Answered | green | a saved answer exists — "Save & Next" records; a selected-but-unsaved option is **not** recorded by the official interface (UG-19/21) |
| Marked for Review | violet | flag set, no saved answer — not evaluated (UG-23) |
| Answered & Marked for Review | violet + green tick | saved answer + flag — evaluated as answered (UG-24/25) |

**Platform policy P-2 (recorded honestly):** the official interfaces record an option only when the candidate presses Save & Next / Mark for Review & Next. NETPrep additionally **autosaves every selection** (debounced PUT) so a refresh never loses work on a practice platform. The five states, buttons and evaluation semantics are faithful; autosave is an additive resilience layer, not a replacement. The palette click still navigates without saving (UG-18), and the keyboard remains available because every shipped profile's accessibility policy declares `keyboardNavigable: true` (screen-reader support; the official UG-17 "keyboard disabled" anti-cheat rule is deliberately not reproduced on a practice platform).

## 5. Virtual scientific calculator (GC-14)

The GATE 2027 brochure §7.3 provides a virtual scientific calculator on screen; personal calculators are prohibited. NETPrep ships the equivalent practice capability, rendered **only** for papers configured `calculator: 'virtual'`:

- **Safe by construction:** a tokenizer → shunting-yard → stack evaluator. Unknown characters, unknown words and malformed expressions are typed errors. `eval` and the `Function` constructor are never used, so no expression can execute anything.
- **Capability set:** DEG/RAD toggle, sin/cos/tan and inverses, ln, log₁₀, eˣ, 10ˣ, xʸ, x², √, 1/x, n!, %, parentheses, π, e, unary minus (mathematical binding: −2² = −4), backspace and clear.
- **Correctness details covered by tests:** function calls pop at their closing paren (so `tenpow(11)^4` evaluates correctly), degree-conversion float noise is cleaned (cos 60° = 0.5 exactly), domain errors (tan 90°, ln 0, √−4, 1/0) are typed errors, results format to 10 significant digits with exponential fallback.
- **Interaction:** mouse/touch only, like the official on-screen calculator; keyboard text entry is intentionally not wired to the display.

## 6. Display settings (accessibility config)

Both shipped accessibility policies declare `fontScalingAvailable` and `highContrastAvailable`. The runner exposes both **only when the frozen paper's block enables them**:

- **A− / A+** scales the question area (prose, code, tables, options) via the standardized CSS `zoom` property at 85 / 100 / 115 / 130 %.
- **High contrast** switches the runner surfaces to a dark scheme. The palette status colours are deliberately preserved — they encode the five answer states, and recolouring them would destroy state information.
- Both settings persist per exam family in `localStorage` (not tied to any identity) and are normalized against tampered storage values.

## 7. Verification (all executed 2026-12-12, live PostgreSQL 17.5)

| Suite | Result |
|---|---|
| `bun test tests/unit/` | **216 pass / 0 fail** (899 assertions; 177 pre-existing + 39 new in `cbt-interface.test.ts`) |
| `bun scripts/verify-cbt-interface.ts` (new, `exam:verify:interface`) | **All 42 checks passed** |
| `bun scripts/verify-cbt-flow.ts` (regression) | **All 82 flow checks passed** |
| `bun scripts/verify-cbt-data-foundation.ts` (regression) | **ALL 77 CHECKS PASSED** |
| `bun scripts/verify-cbt-content.ts`, `verify-exam-profiles.ts` (regression) | pass (GATE-DA correctly still unavailable) |
| `bun run build` | exit 0 — 50/50 static pages, unchanged route count |
| `tsc --noEmit` | clean for all application code |

The 42 interface checks cover: navigation exposure for both shipped families (GATE-CS delivers `calculator: 'virtual'` — GC-14 —, UGC delivers `none`); sanitization invariants with the new fields (no `correctOptionId` / `correctOptionIds` / `numericAnswer` / `explanation` in the delivered paper); the snapshot carrying the frozen block; every enforcement rule of §3 including the legacy-snapshot permissive fallback; expiry semantics with and without auto-submit; and the five response states through the real save API with their evaluation outcomes (UG-23/24/25).

## 8. Out of scope (next prompts)

- **Prompt 7 — session lifecycle:** autosave acknowledgements surfaced per save, multi-tab guards (BroadcastChannel / storage events), and the automatic-finalization resilience hardening. The deadline arithmetic and state machine it needs are in place and verified.
- Candidate-facing labelling of platform policies (P-2, autosave) — F-3 follow-up.
- `showSectionTimer` rendering (both shipped profiles configure `false`); the field is frozen, delivered and documented, the timer chip is a Prompt 7 candidate alongside session telemetry.

## 9. File map

**New:** `src/lib/cbt/navigation.ts`, `src/lib/cbt/calculator-engine.ts`, `src/lib/cbt/display-settings.ts`, `src/components/cbt/calculator.tsx`, `src/components/cbt/display-settings.tsx`, `tests/unit/cbt-interface.test.ts`, `scripts/verify-cbt-interface.ts`, `docs/cbt/18-cbt-candidate-interface.md`.

**Modified:** `src/lib/cbt/types.ts` (snapshot/sanitized paper fields, profile summary accessibility), `src/lib/cbt/paper-builder.ts` (freeze), `src/lib/cbt/attempt.ts` (delivery + enforcement + expiry semantics), `src/lib/cbt/catalogue.ts` (summary accessibility), `src/components/views/exam-runner-view.tsx`, `src/components/cbt/palette.tsx`, `src/components/cbt/question-content.tsx`, `src/components/views/exam-instructions-view.tsx`, `src/app/globals.css`, `package.json` (`exam:verify:interface`).

No model, migration, question bank or legacy route was touched; all changes are additive.
