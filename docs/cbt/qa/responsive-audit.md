# Prompt 23 — Responsive Audit

Status: **PASS** — no horizontal overflow at any tested breakpoint on any
key CBT screen; interactive layouts collapse correctly to touch widths
(hamburger navigation, stacked panels, full-width palette).

## 1. Method

Real Chromium via the dev server on :3000, signed in as the QA fixture
candidate. Two instruments:

1. **Quantitative overflow check** at 375×900 (mobile), 768×900 (tablet)
   and 1280×800 (desktop):
   `document.documentElement.scrollWidth > innerWidth` — any `true`
   means content is cut off or pinches the viewport. All results false
   (no overflow) on every screen and width audited.
2. **Screenshot evidence** (`docs/cbt/qa/evidence/`): home, signed-in
   header, exam dashboard, instructions, runner start, runner answered,
   submit dialog, result, trend dashboard, plus dedicated 375/768
   captures of the runner (`e2e-12/13/17`).

## 2. Results per screen

| Screen | 375 px | 768 px | 1280 px | Screenshots |
| --- | --- | --- | --- | --- |
| Home (marketing + profile cards) | no overflow | no overflow | no overflow | `e2e-01`, `e2e-10`, `e2e-11` |
| Study dashboard | no overflow | no overflow | no overflow | measured in-session |
| Exam dashboard (summary tiles, exam cards, trend chart, history) | no overflow | no overflow | no overflow | `e2e-03`, `e2e-09`, `e2e-16` |
| Instructions (candidate, pattern, marking, navigation, formats) | no overflow | no overflow | no overflow | `e2e-04` (1280) |
| Exam runner (timer, sections, question, palette, calculator) | no overflow | no overflow | no overflow | `e2e-05/06` (1280), `e2e-12` (375), `e2e-13` (768), `e2e-17` (375, live) |
| Submit confirmation dialog | no overflow | — | no overflow | `e2e-07`, `e2e-14` |
| Result view (score, section/type performance, advanced analysis) | no overflow | no overflow | no overflow | `e2e-08`, `e2e-15` |

## 3. Adaptive behaviour observed

- Header collapses to a hamburger menu below the desktop breakpoint; the
  account chip, theme toggle and sign-in stay reachable.
- The runner keeps its three-region layout usable at 375 px: question
  area and controls stack, the palette remains operable, the calculator
  opens as an overlay (its 24 KB chunk loads lazily — Prompt 20 finding).
- The submit dialog's question-state summary grid reflows to one column
  on mobile without clipping.
- Dashboard summary tiles (attempts, average, best, latest, accuracy,
  time) stack vertically at 375 px.
- Text-size ladder (0.85×–2.0×, WCAG 1.4.4) and high-contrast toggle are
  present in the runner at every width (Prompt 22).

## 4. Accessibility baseline re-verified in this pass

- `gate-accessibility.txt` — **55/55** CBT accessibility checks (keyboard
  shortcut layer, contrast contract 26 pairs recomputed — weakest text
  4.55:1, non-text 4.70:1, all AA; skip link; compensatory-time chip).
- Browser run produced zero console errors during the entire candidate
  journey; the only page error captured predates the QA environment fix
  (stale DATABASE_URL) and is documented in the functional report §4.

**Verdict: responsive presentation is release-ready.** Residual
recommendation (low): add automated visual-regression snapshots per
breakpoint in a future maintenance pass; today's evidence is manual +
programmatic overflow checks.
