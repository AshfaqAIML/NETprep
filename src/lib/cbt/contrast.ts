/**
 * WCAG 2.x contrast mathematics + the audited CBT colour contract
 * (Prompt 22 — accessibility and inclusive design).
 *
 * The CBT runner and its high-contrast scheme draw from a fixed, deliberate
 * palette. Every foreground/background pair a candidate can read is listed
 * here once, with the minimum ratio it must meet (text 4.5:1 per 1.4.3,
 * large text 3:1, non-text UI — focus indicators, borders — 3:1 per 1.4.11).
 * The unit suite and scripts/verify-cbt-accessibility.ts assert the whole
 * contract, so a palette tweak that breaks AA fails the build gates instead
 * of quietly regressing.
 *
 * Ratios follow the WCAG 2 relative-luminance definition (sRGB channels
 * linearised with the standard 0.03928 / 1.055 segment function).
 */

export type Rgb = { r: number; g: number; b: number }

/** Parse '#rrggbb' / '#rgb' / 'rgb(...)' into channels. */
export function parseHex(color: string): Rgb {
  const value = color.trim()
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)
  if (match) {
    const hex = match[1]
    const expanded =
      hex.length === 3
        ? hex
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : hex
    return {
      r: Number.parseInt(expanded.slice(0, 2), 16),
      g: Number.parseInt(expanded.slice(2, 4), 16),
      b: Number.parseInt(expanded.slice(4, 6), 16),
    }
  }
  const rgb = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(value)
  if (rgb) {
    return {
      r: Number(rgb[1]),
      g: Number(rgb[2]),
      b: Number(rgb[3]),
    }
  }
  throw new Error(`Unsupported colour literal: ${color}`)
}

/** WCAG 2 relative luminance of an sRGB colour (0 = black, 1 = white). */
export function relativeLuminance(color: string): number {
  const { r, g, b } = parseHex(color)
  const channel = (raw: number): number => {
    const c = raw / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG contrast ratio between two colours (>= 1, <= 21). */
export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground)
  const l2 = relativeLuminance(background)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export interface ContrastPair {
  label: string
  foreground: string
  background: string
  /** 4.5 for body text, 3 for large text and non-text UI. */
  required: number
}

/** Threshold for AA normal text. */
export const AA_TEXT = 4.5
/** Threshold for AA large text and non-text UI (1.4.11). */
export const AA_LARGE_AND_NON_TEXT = 3

/**
 * The complete audited CBT contract: the standard runner palette, the banner
 * / message states, and the high-contrast scheme activated by the display
 * settings control. Hex values mirror the Tailwind classes in
 * src/components/cbt/* and the .cbt-high-contrast rules in globals.css.
 */
export const CBT_CONTRAST_CONTRACT: readonly ContrastPair[] = [
  // --- Standard runner scheme -------------------------------------------
  {
    label: 'Question and option text (slate-900 on white surface)',
    foreground: '#0f172a',
    background: '#ffffff',
    required: AA_TEXT,
  },
  {
    label: 'Helper text under answers (slate-600 on white)',
    foreground: '#475569',
    background: '#ffffff',
    required: AA_TEXT,
  },
  {
    label: 'Meta text (slate-500 on white)',
    foreground: '#64748b',
    background: '#ffffff',
    required: AA_TEXT,
  },
  {
    label: 'Timer chip and header labels (slate-500 on slate-50)',
    foreground: '#64748b',
    background: '#f8fafc',
    required: AA_TEXT,
  },
  {
    label: 'Timer value and section meta (slate-900 on slate-50)',
    foreground: '#0f172a',
    background: '#f8fafc',
    required: AA_TEXT,
  },
  {
    label: 'Palette footer meta (slate-600 on slate-100 page)',
    foreground: '#475569',
    background: '#f1f5f9',
    required: AA_TEXT,
  },
  {
    label: 'Primary buttons and current palette cell (white on slate-900)',
    foreground: '#ffffff',
    background: '#0f172a',
    required: AA_TEXT,
  },
  {
    label: 'Not-answered palette state (white on red-700)',
    foreground: '#ffffff',
    background: '#b91c1c',
    required: AA_TEXT,
  },
  {
    label: 'Answered palette state (white on emerald-700)',
    foreground: '#ffffff',
    background: '#047857',
    required: AA_TEXT,
  },
  {
    label: 'Marked palette state (white on violet-700)',
    foreground: '#ffffff',
    background: '#6d28d9',
    required: AA_TEXT,
  },
  {
    label: 'Critical-time banner (red-800 on red-50)',
    foreground: '#991b1b',
    background: '#fef2f2',
    required: AA_TEXT,
  },
  {
    label: 'Error message boxes (red-800 on red-50)',
    foreground: '#991b1b',
    background: '#fef2f2',
    required: AA_TEXT,
  },
  {
    label: 'Warning boxes, answer-lock notice (amber-900 on amber-50)',
    foreground: '#78350f',
    background: '#fffbeb',
    required: AA_TEXT,
  },
  {
    label: 'Accommodation notice (emerald-900 on emerald-50)',
    foreground: '#064e3b',
    background: '#ecfdf5',
    required: AA_TEXT,
  },
  {
    label: 'Mark-for-review button active (violet-800 on violet-50)',
    foreground: '#5b21b6',
    background: '#f5f3ff',
    required: AA_TEXT,
  },
  {
    label: 'Option marker unselected (slate-700 on white)',
    foreground: '#334155',
    background: '#ffffff',
    required: AA_TEXT,
  },
  // --- Focus indicators (non-text UI, 1.4.11) ---------------------------
  {
    label: 'Keyboard focus outline on light surfaces (slate-900 on white)',
    foreground: '#0f172a',
    background: '#ffffff',
    required: AA_LARGE_AND_NON_TEXT,
  },
  {
    label: 'Keyboard focus outline on the slate-100 page (slate-900 on slate-100)',
    foreground: '#0f172a',
    background: '#f1f5f9',
    required: AA_LARGE_AND_NON_TEXT,
  },
  // --- High-contrast scheme (.cbt-high-contrast in globals.css) ---------
  {
    label: 'High-contrast body (white on black)',
    foreground: '#ffffff',
    background: '#000000',
    required: AA_TEXT,
  },
  {
    label: 'High-contrast surface text (white on #111)',
    foreground: '#ffffff',
    background: '#111111',
    required: AA_TEXT,
  },
  {
    label: 'High-contrast secondary text (#d4d4d4 on #111)',
    foreground: '#d4d4d4',
    background: '#111111',
    required: AA_TEXT,
  },
  {
    label: 'High-contrast header text (#f5f5f5 on #111)',
    foreground: '#f5f5f5',
    background: '#111111',
    required: AA_TEXT,
  },
  {
    label: 'High-contrast muted surface (#f5f5f5 on #1a1a1a)',
    foreground: '#f5f5f5',
    background: '#1a1a1a',
    required: AA_TEXT,
  },
  {
    label: 'High-contrast selected option (white on #003a8c)',
    foreground: '#ffffff',
    background: '#003a8c',
    required: AA_TEXT,
  },
  {
    label: 'High-contrast focus indicator (#ffd400 on black)',
    foreground: '#ffd400',
    background: '#000000',
    required: AA_LARGE_AND_NON_TEXT,
  },
  {
    label: 'High-contrast selected-option border (#69b1ff on #003a8c)',
    foreground: '#69b1ff',
    background: '#003a8c',
    required: AA_LARGE_AND_NON_TEXT,
  },
] as const

export interface ContrastAuditRow extends ContrastPair {
  ratio: number
  pass: boolean
}

/** Evaluate the full contract; throws on the first failure when `strict`. */
export function auditContrastContract(strict = false): ContrastAuditRow[] {
  const rows: ContrastAuditRow[] = []
  for (const pair of CBT_CONTRAST_CONTRACT) {
    const ratio = contrastRatio(pair.foreground, pair.background)
    const row: ContrastAuditRow = {
      ...pair,
      ratio: Number(ratio.toFixed(2)),
      pass: ratio + 1e-9 >= pair.required,
    }
    if (strict && !row.pass) {
      throw new Error(
        `Contrast failure — ${pair.label}: ${row.ratio}:1 < ${pair.required}:1`,
      )
    }
    rows.push(row)
  }
  return rows
}
