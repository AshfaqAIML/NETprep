# Prompt 22 — Accessibility and inclusive CBT design

The CBT surfaces were audited against **WCAG 2.2 AA** and remediated for
candidates with different accessibility requirements: keyboard-only users,
screen-reader users, low-vision users, PwD candidates entitled to authorized
compensatory time, and touch-device users.

Status: **delivered and verified** — 55/55 checks in
`scripts/verify-cbt-accessibility.ts` (live database), 23 new unit tests in
`tests/unit/cbt-accessibility.test.ts` (515 total across the suite), full
regression gates re-run, production build clean.

---

## 1. Audit and remediation summary

| # | Spec requirement | Audit finding before Prompt 22 | Remediation |
| --- | --- | --- | --- |
| 1 | Keyboard navigation | Every action had a button but no key accelerators; the option radio/checkbox inputs were screen-reader-only with **no visible focus indicator on their styled label** | Full shortcut layer (§2) + label focus indicator (§4) |
| 2 | Screen-reader compatibility | Good bones (landmarks, labelled palette, timer roles) but no announcements for question moves / option picks | Polite live region + event-driven announcements (§5) |
| 3 | Semantic question controls | Native inputs inside labels with `radiogroup`/`group` roles already; groups lacked a name; NAT helper text was not programmatically tied to the input | `aria-label` on every answer group, `aria-describedby` for the NAT hint and the MSQ rule (§6) |
| 4 | Visible focus indicators | Component-level `focus-visible:ring` existed on palette cells / section tabs; nothing global — custom buttons and prose links had no visible focus | Global focus baseline honouring existing rings (§4) |
| 5 | Accessible palette states | Palette states already colour + text legend; focus ring present | Verified, unchanged (audit rows in §9) |
| 6 | Text resizing | A−/A+ ladder capped at 130%; WCAG 1.4.4 needs 200% | Ladder extended to 0.85 → **2.0** (§7) |
| 7 | Contrast compliance | Palette never formally measured | 26-pair audited contract, weakest text pair 4.55:1 — all AA (§9) |
| 8 | Reduced-motion preference | None: transitions and spinners ran regardless of OS preference | Global `prefers-reduced-motion` block (§8) |
| 9 | Clear error messages | Human-readable messages existed; submission/expiry error boxes were not announced | `role="alert"` on both error surfaces (§5) |
| 10 | Accessible mathematical content | KaTeX already emits hidden MathML (its default) — but not pinned | `output: 'htmlAndMathml'` pinned explicitly (§10) |
| 11 | Touch-friendly controls | Palette cells 36px, contrast toggle 32px; A−/A+ were exactly 24px (2.5.8 minimum, no headroom) | A−/A+ enlarged to 28px (§11) |

## 2. Keyboard navigation (`src/lib/cbt/keyboard.ts`)

A pure resolver — the single source of truth for the mapping — wired into the
runner through one window listener that reads a context ref refreshed every
render (the countdown re-renders twice a second; the listener never re-attaches).

| Key | Action |
| --- | --- |
| `1` … `9` | select option N (MCQ); toggle option N (MSQ) |
| `←` / `P` | previous question |
| `→` / `N` | next question |
| `S` | Save & next |
| `M` | toggle Mark for review |
| `C` | clear response |
| `?` | open the shortcut reference dialog |

Design rules enforced by the resolver and asserted by the suite:

- **No keyboard-only functionality** — every action has a visible button.
- **Text entry is never hijacked** — keystrokes aimed at the numerical-answer
  input (or any input/textarea/contenteditable) are ignored, so typing `1.25`
  cannot select option 1.
- **Modals suspend shortcuts** — with the palette, instructions, calculator,
  submit or expiry dialogs open, movement and answering keys are inert
  (those surfaces manage their own keys, including Escape). `?` stays live.
- **Modifier combinations are untouched** — Ctrl/Cmd/Alt pass through to the
  browser and assistive technology.
- **The frozen paper configuration is honoured** — backward keys refuse when
  `allowBackwardNavigation` is false, `M` refuses when review marking is
  disabled, all answering keys refuse while the answer is locked
  (`allowAnswerChange` false with a saved answer) or the tab is a mirror.
- A **Shortcuts** button in the header plus a `?`-key reference dialog document
  the mapping in-product; the instructions sheet points to it.

## 3. Landmarks, skip link and reflow

- `Skip to question` link (visually hidden until focused) bypasses the
  twelve-button header straight to the question card (`#cbt-question-area`,
  `tabIndex={-1}` target) — WCAG 2.4.1.
- The question header remains a semantic `h1` (`Question 12`), sections and
  palette groups are labelled `<section aria-label>`s, the timer keeps
  `role="timer"`, the palette footer keeps the count summary.

## 4. Focus indicators

- `*:focus-visible:not([class*="focus-visible:ring"]):not([class*="focus:ring"])`
  draws a 2px `--ring` outline with offset for anything that does not already
  draw its own Tailwind ring — the class-attribute guard prevents double
  indicators. Covers custom buttons, prose links in question content and
  section tabs.
- Answer options: the native control is `.sr-only` inside the styled label,
  so `.cbt-option:has(input:focus-visible)` moves the indicator to the label
  (slate-900 outline normally, `#ffd400` in high contrast) — the keyboard
  user always sees where focus is; mouse clicks stay clean.

## 5. Announcements and error clarity

- One polite live region (`role="status" aria-live="polite"`) announces:
  question moves (`Question 12 of 150. Not answered.`), option picks
  (`Option B selected.`), MSQ toggles, review-mark changes, response clearing.
- Submission and timer-expiry error boxes now carry `role="alert"`.
- Autosave status was already an `aria-live="polite"` region with a Retry
  action; the existing human-readable navigation denial messages and sonner
  toasts (aria-live) are retained.

## 6. Semantic question controls

- Every MCQ group: `role="radiogroup"` + `aria-label="Answer options"`;
  every MSQ group: `role="group"` + label + `aria-describedby` pointing at
  the "select all correct options" rule.
- NAT input keeps its `<label for>` and gains `aria-describedby` to the
  precision hint.
- Hindi-delivered content is marked `lang="hi"` — on the question block when
  the reviewed Hindi translation exists, and per option only when that exact
  option's translation exists (WCAG 3.1.2 Language of Parts). The
  no-translation fallback keeps the document language.

## 7. Text resizing (WCAG 1.4.4)

The A−/A+ ladder now offers `0.85 / 1 / 1.15 / 1.3 / 1.5 / 2.0` — reaching
the 200% target inside the exam. Persisted settings survive refreshes; a
corrupt or out-of-range persisted value falls back to 100% (asserted). The
browser's own zoom covers page-level scaling.

## 8. Reduced motion (WCAG 2.3.3)

`@media (prefers-reduced-motion: reduce)` collapses animation and transition
durations globally (`0.01ms`, single iteration, `scroll-behavior: auto`).
State changes stay instant — nothing informational is removed.

## 9. Contrast compliance (WCAG 1.4.3 / 1.4.11)

`src/lib/cbt/contrast.ts` implements the WCAG relative-luminance ratio and
pins the **audited contract**: 26 foreground/background pairs covering the
standard runner scheme, banners, palette states, focus indicators and the
high-contrast scheme. The suite recomputes every ratio from the hex values
mirroring the Tailwind classes — a palette tweak that breaks AA now fails
the gates. Current results: weakest text pair 4.55:1 (slate-500 on slate-50),
weakest non-text pair 4.70:1 (#69b1ff on #003a8c). All pass.

## 10. Accessible mathematical content

`rehype-katex` is pinned to `output: 'htmlAndMathml'` (explicitly, though it
is the KaTeX default): every formula ships a visually-hidden MathML copy that
assistive technology reads, so equations are never image-of-text.
`throwOnError: false` keeps a malformed formula from breaking a live exam.

## 11. Touch-friendly controls

Palette cells 36px, contrast toggle 32px, primary action buttons ≥32px — all
above the WCAG 2.5.8 24px minimum. The A−/A+ keys were exactly 24px and were
enlarged to 28px for headroom.

## 12. Time accommodations — authorized compensatory time

The entitlement machinery existed from earlier prompts
(`CandidateAccommodation` rows + the profile's
`accessibility.compensatoryTime` policy + `resolveCompensatoryTime`).
Prompt 22 closes two gaps:

1. **Snapshot bug fixed.** `startAttempt` computed compensatory seconds but
   never wrote `ExamAttempt.accommodationApplied` — the column that explains
   the attempt's timing post-hoc was always null. Both start paths
   (`src/lib/cbt/attempt.ts` and managed exams in
   `src/lib/exam-builder/managed-attempt.ts`) now snapshot
   `{ compensatorySec, grants: [{kind, value, profileFamily}] }` whenever
   extra time was granted.
2. **Candidate transparency.** The attempt payload now carries
   `accommodation: CbtAppliedAccommodation | null`, and the runner renders an
   emerald `+36m compensatory time` chip beside the clock explaining that
   authorized compensatory time is included.

What the suite proves about the authorization chain (`[4/5]` of the verify
script):

- starting an attempt **never creates** a `CandidateAccommodation` row —
  there is no automatic assignment anywhere;
- without a grant the clock equals the profile duration exactly and no
  snapshot is written;
- an active 20% grant extends `durationSec` by exactly the granted share
  (2160s for UGC's 180-minute paper), snapshotted and exposed on the payload;
- a 50% grant is capped at the UGC policy's `maxPercent` (20%);
- minutes-kind and scribe/screen-reader grants never change a percent-basis
  clock;
- a revoked grant stops applying on the next start;
- a profile whose policy says `supported: false` grants nothing even with an
  active row present.

**Accommodation vs official entitlement — the distinction the spec asks
for.** Platform accessibility features (text size, high contrast, reduced
motion, keyboard shortcuts) are cosmetic preferences available to every
candidate; they never change timing or scoring. Compensatory time is an
**official examination entitlement**: it exists only because (a) the
examination profile's policy declares support for it and (b) an
administrator (permission `accommodation.manage`, Prompt 19 RBAC) explicitly
granted it under `requiresApproval`. The runner chip labels it accordingly,
and the timing is and remains fully server-authoritative.

## 13. Implementation inventory

| File | Change |
| --- | --- |
| `src/lib/cbt/keyboard.ts` | new — shortcut resolver + reference data |
| `src/lib/cbt/contrast.ts` | new — WCAG ratio math + 26-pair audited contract |
| `src/app/globals.css` | reduced-motion block, global focus baseline, option focus indicator |
| `src/components/views/exam-runner-view.tsx` | keyboard layer, skip link, live region, shortcuts dialog, accommodation chip, `role="alert"` |
| `src/components/cbt/question-content.tsx` | group names, described hints, `lang` of parts |
| `src/components/cbt/display-settings.tsx` | 28px A−/A+ targets |
| `src/lib/cbt/display-settings.ts` | ladder to 200% |
| `src/components/shared/markdown.tsx` | KaTeX MathML pinned |
| `src/lib/cbt/types.ts` | `CbtAppliedAccommodation`, `attempt.accommodation` |
| `src/lib/cbt/attempt.ts` | `resolveCompensatoryTime` (grants snapshot), `accommodationApplied` written at start, `parseAppliedAccommodation`, payload exposure |
| `src/lib/exam-builder/managed-attempt.ts` | same snapshot on the managed-exam start path |
| `scripts/verify-cbt-accessibility.ts` | new — 55-check gate (npm `exam:verify:accessibility`) |
| `tests/unit/cbt-accessibility.test.ts` | new — 23 unit tests |

## 14. Verification

```
bun scripts/verify-cbt-accessibility.ts   55/55 (new)
bun test tests/unit/                      515 pass / 0 fail (23 new)
bun scripts/verify-cbt-security.ts        98/98
bun scripts/verify-cbt-admin-dashboard.ts 57
bun scripts/verify-cbt-interface.ts        42
bun scripts/verify-cbt-session.ts          38
bun scripts/verify-cbt-flow.ts             82
bun scripts/verify-cbt-scoring.ts         182
bun scripts/verify-cbt-dashboard.ts       79/79
bun scripts/verify-cbt-resilience.ts       67
npx tsc --noEmit                           src/ clean
bun run build                              production build
```

## 15. Residual recommendations (documented, not blocking)

- Automated checks cover computed contrast, semantics and server behaviour;
  a **manual pass with a real screen reader + keyboard-only session** on the
  target devices (NVDA/Firefox, VoiceOver/Safari, TalkBack) is the natural
  next step and should be recorded separately.
- The Prompt 17 exam-centre simulator shares the global CSS baselines
  (reduced motion, focus, MathML) and the display-settings control; its own
  button row does not yet carry the full shortcut layer — extending
  `resolveCbtShortcut` there is a drop-in follow-up.
- The per-grant cap semantics (two scoped grants each capped at 20% can
  stack to 40%) is intentional flexibility for split decisions; if the
  authority ever publishes a hard total cap, cap the sum in
  `resolveCompensatoryTime`.
