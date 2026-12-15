/**
 * Independent answer solvers for the expansion pipeline (Prompt 13).
 *
 * QUALITY-CONTROL CONTRACT: this module re-derives every candidate answer
 * from the RENDERED QUESTION TEXT alone, using implementations deliberately
 * separate from the generators (templates-numeric.ts / templates-code.ts):
 *
 *   - numeric: parameters are re-extracted from the stem with this module's
 *     own regexes, and answers are re-derived with different formulations
 *     (iterative sums where generators used closed forms, enumerations where
 *     generators used combinatorial identities);
 *   - code: the rendered C-like text is tokenized, parsed and executed by a
 *     recursive-descent interpreter written here — a second, independent
 *     execution engine next to the generator's IR walker;
 *   - concept: the stem is re-matched against the curated registry and the
 *     stamped option is checked against the registry's canonical answer.
 *
 * A generator never validates its own output; a candidate passes the solve
 * stage only when the derived answer agrees with the stamped answer.
 */

import type { CandidateDifficulty } from './templates'
import { CONCEPT_TEMPLATE_SPECS } from './templates-concept'

// ---------------------------------------------------------------------------
// Numeric solvers
// ---------------------------------------------------------------------------

export interface SolveNumberResult {
  agrees: boolean
  derived: number | null
  detail: string
}

const EPS = 1e-6

function num(text: string, pattern: RegExp): number {
  const match = text.match(pattern)
  if (!match) throw new Error(`solver could not parse the stem (${pattern.source})`)
  const value = Number.parseFloat(match[1] as string)
  if (!Number.isFinite(value)) throw new Error('solver parsed a non-finite number')
  return value
}

/** Iterate a numeric matcher to extract every group occurrence. */
function nums(text: string, pattern: RegExp): number[] {
  const out: number[] = []
  const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g')
  let match = re.exec(text)
  while (match) {
    out.push(Number.parseFloat(match[1] as string))
    match = re.exec(text)
  }
  if (out.length === 0) throw new Error(`solver found no numbers for (${pattern.source})`)
  return out
}

function factorial(n: number): number {
  let acc = 1
  for (let i = 2; i <= n; i += 1) acc *= i
  return acc
}

function agreesWithin(a: number, b: number, tolerance: number): boolean {
  return Math.abs(a - b) <= tolerance
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals
  return Math.round(value * f) / f
}

/**
 * Solve a rendered numeric stem. `expected` is the generator's stamped
 * answer; it is compared only AFTER the independent derivation below.
 */
export function solveNumericStem(
  templateId: string,
  stem: string,
  expected: number,
): SolveNumberResult {
  try {
    const derived = deriveNumeric(templateId, stem)
    const tolerance = deriveTolerance(expected)
    const agrees = agreesWithin(derived, expected, tolerance)
    return {
      agrees,
      derived,
      detail: agrees
        ? `independent derivation matches (${derived})`
        : `independent derivation disagrees (derived ${derived}, stamped ${expected})`,
    }
  } catch (error) {
    return { agrees: false, derived: null, detail: (error as Error).message }
  }
}

function deriveTolerance(expected: number): number {
  const magnitude = Math.abs(expected)
  if (magnitude < 1) return 1e-4
  if (magnitude < 10) return 5e-3
  if (magnitude < 1000) return 5e-2
  return Math.max(5e-2, magnitude * 1e-5)
}

function deriveNumeric(templateId: string, stem: string): number {
  switch (templateId) {
    case 'num-percentage-change': {
      if (stem.includes('handling charge')) {
        const base = num(stem, /lists a device at Rs\. (\d+)/)
        const up = num(stem, /marks the price up by (\d+)%/)
        const down = num(stem, /offers a discount of (\d+)%/)
        const recover = num(stem, /handling charge of (\d+)%/)
        // Independent evaluation: work cent-by-cent via repeated scaling.
        let value = base * 100
        value = value * (100 + up) / 100
        value = value * (100 - down) / 100
        value = value * (100 + recover) / 100
        return roundTo(value / 100, 2)
      }
      if (stem.includes('next year the new fee is decreased')) {
        const base = num(stem, /fee of a study circle is Rs\. (\d+)/)
        const up = num(stem, /increased by (\d+)%/)
        const down = num(stem, /decreased by (\d+)%/)
        let value = base * 100
        value = value * (100 + up) / 100
        value = value * (100 - down) / 100
        return roundTo(value / 100, 2)
      }
      const base = num(stem, /price of a laboratory manual is Rs\. (\d+)/)
      const pct = num(stem, /price is (?:increased|decreased) by (\d+)%/)
      const direction = /price is increased by/.test(stem) ? 1 : -1
      return roundTo(base * (100 + direction * pct) / 100, 2)
    }
    case 'num-average-composite': {
      if (stem.includes('temperature readings')) {
        const n = num(stem, /average of (\d+) temperature readings/)
        const avgA = num(stem, /readings is (\d+) degrees/)
        const remaining = num(stem, /remaining (\d+) readings/)
        const avgB = num(stem, /readings becomes (\d+) degrees/)
        return roundTo(n * avgA - remaining * avgB, 2)
      }
      if (stem.includes('training programme')) {
        const batches = nums(stem, /(\d+) scholars with average score/)
        const scores = nums(stem, /average score (\d+)/)
        let total = 0
        let count = 0
        for (let i = 0; i < batches.length; i += 1) {
          total += (batches[i] as number) * (scores[i] as number)
          count += batches[i] as number
        }
        return roundTo(total / count, 2)
      }
      const n1 = num(stem, /(\d+) candidates of section A/)
      const a1 = num(stem, /section A average (\d+) marks/)
      const n2 = num(stem, /(\d+) candidates of section B/)
      const a2 = num(stem, /section B average (\d+) marks/)
      return roundTo((n1 * a1 + n2 * a2) / (n1 + n2), 2)
    }
    case 'num-ratio-division': {
      if (stem.includes('donated to a library')) {
        const total = num(stem, /receives Rs\. (\d+), out of which/)
        const donation = num(stem, /which Rs\. (\d+) is donated/)
        const parts = stem.match(/ratio (\d+) : (\d+) : (\d+)/)
        if (!parts) throw new Error('solver: three-part ratio not found')
        const [a, b, c] = [Number(parts[1]), Number(parts[2]), Number(parts[3])]
        const rest = (total - donation) * 100
        return roundTo(rest * Number(a) / (a + b + c) / 100, 2)
      }
      if (stem.includes('How much more does the first student receive')) {
        const total = num(stem, /prize fund of Rs\. (\d+)/)
        const parts = stem.match(/ratio (\d+) : (\d+) : (\d+)/)
        if (!parts) throw new Error('solver: ratio not found')
        const [a, b, c] = [Number(parts[1]), Number(parts[2]), Number(parts[3])]
        const unitShare = total / (a + b + c)
        return roundTo(unitShare * (a - b), 2)
      }
      const total = num(stem, /grant of Rs\. (\d+)/)
      const parts = stem.match(/ratio (\d+) : (\d+)/)
      if (!parts) throw new Error('solver: two-part ratio not found')
      const [a, b] = [Number(parts[1]), Number(parts[2])]
      return roundTo((total * a) / (a + b), 2)
    }
    case 'num-interest': {
      const principal = num(stem, /Rs\. (\d+)/)
      const rate = num(stem, /(\d+)%/)
      const years = num(stem, /for (\d+) years/)
      if (stem.includes('Anuradha')) {
        const ci = principal * (1 + rate / 100) ** years - principal
        const si = principal * rate * years / 100
        return roundTo(ci - si, 2)
      }
      if (stem.includes('simple interest per annum')) {
        return roundTo(principal * rate * years / 100, 2)
      }
      return roundTo(principal * (1 + rate / 100) ** years - principal, 2)
    }
    case 'num-speed-time': {
      // Uniform model: every leg matches "N km ... at S km/h".
      const legs: Array<[number, number]> = []
      const legRegex = /(\d+) km[^.;]*?at (\d+) km\/h/g
      let legMatch = legRegex.exec(stem)
      while (legMatch) {
        legs.push([Number(legMatch[1]), Number(legMatch[2])])
        legMatch = legRegex.exec(stem)
      }
      if (legs.length < 2) throw new Error('solver: journey legs not found')
      let distance = 0
      let time = 0
      for (const [d, s] of legs) {
        distance += d
        time += d / s
      }
      return roundTo(distance / time, 2)
    }
    case 'num-work-rate': {
      if (stem.includes('Three archivists')) {
        const all = stem.match(/(\d+), (\d+) and (\d+) days respectively/)
        if (!all) throw new Error('solver: three-day list not found')
        const [a, b, c] = [Number(all[1]), Number(all[2]), Number(all[3])]
        return roundTo(1 / (1 / a + 1 / b + 1 / c), 2)
      }
      if (stem.includes('Copier A')) {
        const a = num(stem, /job in (\d+) days/)
        const t = num(stem, /alone for (\d+) days/)
        const b = num(stem, /needs (\d+) days/)
        const remaining = 1 - t / a
        return roundTo(t + remaining / (1 / a + 1 / b), 2)
      }
      const a = num(stem, /manuscripts in (\d+) days/)
      const b = num(stem, /same set in (\d+) days/)
      return roundTo((a * b) / (a + b), 2)
    }
    case 'num-counting-permutation': {
      if (stem.includes('music discs')) {
        const n = num(stem, /has (\d+) distinct music discs/)
        return factorial(n - 1) * 2
      }
      if (stem.includes('must always stand next to each other')) {
        const n = num(stem, /arrange (\d+) distinct volumes/)
        const k = num(stem, /but (\d+) particular volumes/)
        return factorial(n - k + 1) * factorial(k)
      }
      const n = num(stem, /(\d+) distinct volumes be arranged/)
      return factorial(n)
    }
    case 'num-probability-basic': {
      if (stem.includes('quality box')) {
        const good = num(stem, /contains (\d+) working units/)
        const bad = num(stem, /and (\d+) defective units/)
        // Independent enumeration of every unordered pair.
        let favourable = 0
        let total = 0
        for (let i = 0; i < good + bad; i += 1) {
          for (let j = i + 1; j < good + bad; j += 1) {
            total += 1
            if (i < good || j < good) favourable += 1
          }
        }
        return roundTo(favourable / total, 4)
      }
      if (stem.includes('Two fair dice')) {
        const target = num(stem, /is exactly (\d+)/)
        // Independent enumeration of all 36 ordered outcomes.
        let count = 0
        for (let i = 1; i <= 6; i += 1) {
          for (let j = 1; j <= 6; j += 1) {
            if (i + j === target) count += 1
          }
        }
        return roundTo(count / 36, 4)
      }
      const n = num(stem, /tossed (\d+) times/)
      const k = num(stem, /exactly (\d+) heads/)
      // Independent enumeration over all 2^n sequences.
      let sequences = 0
      let favourable = 0
      for (let mask = 0; mask < 2 ** n; mask += 1) {
        sequences += 1
        let ones = 0
        let value = mask
        for (let bit = 0; bit < n; bit += 1) {
          if (value % 2 === 1) ones += 1
          value = Math.floor(value / 2)
        }
        if (ones === k) favourable += 1
      }
      return roundTo(favourable / sequences, 4)
    }
    case 'num-series-ap-gp': {
      if (stem.includes('pendulum')) {
        const first = num(stem, /swings (\d+) metres/)
        const n = num(stem, /in (\d+) swings/)
        // Independent iterative summation.
        let total = 0
        let distance = first
        for (let i = 0; i < n; i += 1) {
          total += distance
          distance /= 2
        }
        return roundTo(total, 4)
      }
      if (stem.includes('bacterial culture')) {
        const first = num(stem, /initially measures (\d+) thousand cells/)
        const ratio = num(stem, /factor of (\d+) every hour/)
        const n = num(stem, /after (\d+) hours/)
        let value = first
        for (let i = 0; i < n; i += 1) value *= ratio
        return value
      }
      const first = num(stem, /(\d+) seats in the first row/)
      const diff = num(stem, /(\d+) more seats/)
      const rows = num(stem, /(\d+) rows in total/)
      // Independent iterative summation instead of the closed form.
      let total = 0
      let seats = first
      for (let i = 0; i < rows; i += 1) {
        total += seats
        seats += diff
      }
      return total
    }
    case 'num-profit-loss': {
      const cost = num(stem, /Rs\. (\d+)/)
      if (stem.includes('resells it at a further')) {
        const pct = num(stem, /profit of (\d+)%/)
        return roundTo(cost * (1 + pct / 100) ** 2, 2)
      }
      if (stem.includes('marks it up by')) {
        const markup = num(stem, /marks it up by (\d+)%/)
        const discount = num(stem, /discount of (\d+)%/)
        return roundTo(cost * (1 + markup / 100) * (1 - discount / 100), 2)
      }
      const pct = num(stem, /profit of (\d+)%/)
      return roundTo(cost * (1 + pct / 100), 2)
    }
    default:
      throw new Error(`solver has no numeric derivation for template ${templateId}`)
  }
}

void EPS

// ---------------------------------------------------------------------------
// Code solver: tokenizer + recursive-descent interpreter for the rendered
// C-like text (and the fixed recursion shape).
// ---------------------------------------------------------------------------

type Token =
  | { t: 'num'; v: number }
  | { t: 'id'; v: string }
  | { t: 'kw'; v: string }
  | { t: 'op'; v: string }
  | { t: 'punct'; v: string }

function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const isDigit = (c: string) => c >= '0' && c <= '9'
  const isIdentStart = (c: string) => /[A-Za-z_]/.test(c)
  while (i < source.length) {
    const c = source[i] as string
    if (c === ' ' || c === '\n' || c === '\t' || c === '\r') {
      i += 1
      continue
    }
    if (c === '"') {
      // string literal (the printf format) — skip it whole
      const end = source.indexOf('"', i + 1)
      if (end < 0) throw new Error('solver: unterminated string literal')
      tokens.push({ t: 'punct', v: '"' + source.slice(i + 1, end) + '"' })
      i = end + 1
      continue
    }
    if (isDigit(c)) {
      let j = i
      while (j < source.length && isDigit(source[j] as string)) j += 1
      tokens.push({ t: 'num', v: Number(source.slice(i, j)) })
      i = j
      continue
    }
    if (isIdentStart(c)) {
      let j = i
      while (j < source.length && /[A-Za-z0-9_]/.test(source[j] as string)) j += 1
      const word = source.slice(i, j)
      const keywords = ['int', 'while', 'if', 'else', 'for', 'return', 'printf']
      tokens.push(keywords.includes(word) ? { t: 'kw', v: word } : { t: 'id', v: word })
      i = j
      continue
    }
    const two = source.slice(i, i + 2)
    if (['<=', '>=', '==', '!='].includes(two)) {
      tokens.push({ t: 'op', v: two })
      i += 2
      continue
    }
    if ('+-*/%<>=!'.includes(c)) {
      tokens.push({ t: 'op', v: c })
      i += 1
      continue
    }
    if ('(){};,'.includes(c)) {
      tokens.push({ t: 'punct', v: c })
      i += 1
      continue
    }
    throw new Error(`solver: unexpected character '${c}'`)
  }
  return tokens
}

interface CParser {
  pos: number
  tokens: Token[]
}

function peek(p: CParser): Token {
  return p.tokens[p.pos] as Token
}

function expect(p: CParser, kind: Token['t'], value?: string): Token {
  const token = peek(p)
  if (token.t !== kind || (value !== undefined && token.v !== value)) {
    throw new Error(`solver: expected ${kind} ${value ?? ''}, got ${token.t} ${token.v}`)
  }
  p.pos += 1
  return token
}

function accept(p: CParser, kind: Token['t'], value?: string): boolean {
  if (p.pos >= p.tokens.length) return false
  const token = peek(p)
  if (token.t === kind && (value === undefined || token.v === value)) {
    p.pos += 1
    return true
  }
  return false
}

type CExpr =
  | { k: 'num'; v: number }
  | { k: 'var'; name: string }
  | { k: 'bin'; op: string; l: CExpr; r: CExpr }
  | { k: 'call'; arg: CExpr }

type CCond = { l: CExpr; op: string; r: CExpr }

type CStmt =
  | { k: 'assign'; name: string; rhs: CExpr }
  | { k: 'while'; cond: CCond; body: CStmt[] }
  | { k: 'if'; cond: CCond; then: CStmt[]; else: CStmt[] }
  | { k: 'for'; name: string; from: number; to: number; body: CStmt[] }
  | { k: 'return'; expr: CExpr }

function parseExpr(p: CParser): CExpr {
  let left = parseTerm(p)
  while (accept(p, 'op', '+') || accept(p, 'op', '-')) {
    const op = String((p.tokens[p.pos - 1] as Token).v)
    left = { k: 'bin', op, l: left, r: parseTerm(p) }
  }
  return left
}

function parseTerm(p: CParser): CExpr {
  let left = parseFactor(p)
  while (accept(p, 'op', '*') || accept(p, 'op', '/') || accept(p, 'op', '%')) {
    const op = String((p.tokens[p.pos - 1] as Token).v)
    left = { k: 'bin', op, l: left, r: parseFactor(p) }
  }
  return left
}

function parseFactor(p: CParser): CExpr {
  const token = peek(p)
  if (token.t === 'num') {
    p.pos += 1
    return { k: 'num', v: token.v }
  }
  if (token.t === 'id') {
    p.pos += 1
    if (accept(p, 'punct', '(')) {
      const arg = parseExpr(p)
      expect(p, 'punct', ')')
      return { k: 'call', arg }
    }
    return { k: 'var', name: token.v }
  }
  if (token.t === 'punct' && token.v === '(') {
    p.pos += 1
    const inner = parseExpr(p)
    expect(p, 'punct', ')')
    return inner
  }
  throw new Error(`solver: unexpected token in expression: ${token.t} ${token.v}`)
}

function parseCond(p: CParser): CCond {
  expect(p, 'punct', '(')
  const l = parseExpr(p)
  const opToken = peek(p)
  if (opToken.t !== 'op' || !['<', '<=', '>', '>=', '==', '!='].includes(opToken.v)) {
    throw new Error(`solver: expected comparison operator, got ${opToken.v}`)
  }
  p.pos += 1
  const r = parseExpr(p)
  expect(p, 'punct', ')')
  return { l, op: opToken.v, r }
}

function parseBlock(p: CParser): CStmt[] {
  expect(p, 'punct', '{')
  const body: CStmt[] = []
  while (!accept(p, 'punct', '}')) {
    body.push(parseStmt(p))
  }
  return body
}

function parseStmt(p: CParser): CStmt {
  const token = peek(p)
  if (token.t === 'id') {
    p.pos += 1
    expect(p, 'op', '=')
    const rhs = parseExpr(p)
    expect(p, 'punct', ';')
    return { k: 'assign', name: token.v, rhs }
  }
  if (token.t === 'kw' && token.v === 'while') {
    p.pos += 1
    const cond = parseCond(p)
    const body = parseBlock(p)
    return { k: 'while', cond, body }
  }
  if (token.t === 'kw' && token.v === 'if') {
    p.pos += 1
    const cond = parseCond(p)
    const then = parseBlock(p)
    const elseBody: CStmt[] = []
    if (accept(p, 'kw', 'else')) {
      elseBody.push(...parseBlock(p))
    }
    return { k: 'if', cond, then, else: elseBody }
  }
  if (token.t === 'kw' && token.v === 'for') {
    p.pos += 1
    expect(p, 'punct', '(')
    expect(p, 'kw', 'int')
    const name = (expect(p, 'id') as { v: string }).v
    expect(p, 'op', '=')
    const from = (expect(p, 'num') as { v: number }).v
    expect(p, 'punct', ';')
    const guard = (expect(p, 'id') as { v: string })
    void guard
    const opToken = expect(p, 'op') as { v: string }
    if (opToken.v !== '<=') throw new Error('solver: only <= loop bounds are supported')
    const to = (expect(p, 'num') as { v: number }).v
    expect(p, 'punct', ';')
    const incName = (expect(p, 'id') as { v: string })
    void incName
    expect(p, 'op', '=')
    const plusName = (expect(p, 'id') as { v: string })
    void plusName
    expect(p, 'op', '+')
    const one = (expect(p, 'num') as { v: number })
    if (one.v !== 1) throw new Error('solver: only +1 increments are supported')
    expect(p, 'punct', ')')
    const body = parseBlock(p)
    return { k: 'for', name, from, to, body }
  }
  if (token.t === 'kw' && token.v === 'return') {
    p.pos += 1
    const expr = parseExpr(p)
    expect(p, 'punct', ';')
    return { k: 'return', expr }
  }
  throw new Error(`solver: unexpected statement token ${token.t} ${token.v}`)
}

interface ParsedProgram {
  decls: Array<{ name: string; value: number }>
  body: CStmt[]
  print: CExpr
  /** Fixed-shape recursion support. */
  func?: { name: string; param: string; guardCond: CCond; guardReturn: CExpr; finalReturn: CExpr }
}

function parseProgram(source: string): ParsedProgram {
  const p: CParser = { pos: 0, tokens: tokenize(source) }
  const decls: ParsedProgram['decls'] = []
  const program: ParsedProgram = { decls, body: [], print: { k: 'num', v: 0 } }

  // Optional single function definition (the recursion family).
  // Non-destructive lookahead: `int f ( int n ) { ...` distinguishes the
  // function shape from plain `int name = value;` declarations.
  const looksLikeFunction =
    p.tokens.length > 5 &&
    peek(p).t === 'kw' && (peek(p) as { v: string }).v === 'int' &&
    p.tokens[1]?.t === 'id' &&
    p.tokens[2]?.t === 'punct' && p.tokens[2]?.v === '(' &&
    p.tokens[3]?.t === 'kw' && p.tokens[3]?.v === 'int' &&
    p.tokens[4]?.t === 'id' &&
    p.tokens[5]?.t === 'punct' && p.tokens[5]?.v === ')'
  if (looksLikeFunction) {
    p.pos += 6 // int f ( int n )
    const fname = (p.tokens[1] as { v: string }).v
    const param = (p.tokens[4] as { v: string }).v
    expect(p, 'punct', '{')
    expect(p, 'kw', 'if')
    const guardCond = parseCond(p)
    const guardBody = parseBlock(p)
    const guardReturn = guardBody.find((s) => s.k === 'return')
    if (!guardReturn || guardReturn.k !== 'return') throw new Error('solver: guard must return')
    const finalReturn0 = parseStmt(p)
    if (finalReturn0.k !== 'return') throw new Error('solver: function tail must return')
    expect(p, 'punct', '}')
    program.func = { name: fname, param, guardCond, guardReturn: guardReturn.expr, finalReturn: finalReturn0.expr }
  }

  // Declarations and statements.
  while (p.pos < p.tokens.length && peek(p).t === 'kw' && (peek(p) as { v: string }).v === 'int') {
    p.pos += 1
    const name = (expect(p, 'id') as { v: string }).v
    expect(p, 'op', '=')
    const value = (expect(p, 'num') as { v: number }).v
    expect(p, 'punct', ';')
    decls.push({ name, value })
  }
  while (!(peek(p).t === 'kw' && (peek(p) as { v: string }).v === 'printf')) {
    program.body.push(parseStmt(p))
  }
  expect(p, 'kw', 'printf')
  expect(p, 'punct', '(')
  // Skip the format string.
  const fmt = expect(p, 'punct') as { v: string }
  if (!fmt.v.startsWith('"')) throw new Error('solver: printf format string expected')
  expect(p, 'punct', ',')
  const printExpr = parseExpr(p)
  expect(p, 'punct', ')')
  expect(p, 'punct', ';')
  program.print = printExpr
  return program
}

const SOLVER_STEP_LIMIT = 50_000
const SOLVER_DEPTH_LIMIT = 200

function evalC(expr: CExpr, env: Map<string, number>, func: ParsedProgram['func']): number {
  if (expr.k === 'num') return expr.v
  if (expr.k === 'var') {
    const value = env.get(expr.name)
    if (value === undefined) throw new Error(`solver: undefined variable ${expr.name}`)
    return value
  }
  if (expr.k === 'call') {
    if (!func) throw new Error('solver: call with no function defined')
    const arg = evalC(expr.arg, env, func)
    if ((env.get('__depth__') ?? 0) > SOLVER_DEPTH_LIMIT) throw new Error('solver: recursion depth exceeded')
    env.set('__depth__', (env.get('__depth__') ?? 0) + 1)
    try {
      return callFunction(func, arg)
    } finally {
      env.set('__depth__', (env.get('__depth__') ?? 0) - 1)
    }
  }
  const l = evalC(expr.l, env, func)
  const r = evalC(expr.r, env, func)
  switch (expr.op) {
    case '+': return l + r
    case '-': return l - r
    case '*': return l * r
    case '/': return Math.floor(l / r)
    case '%': return l % r
    default: throw new Error(`solver: unsupported operator ${expr.op}`)
  }
}

function evalCondC(cond: CCond, env: Map<string, number>, func: ParsedProgram['func']): boolean {
  const l = evalC(cond.l, env, func)
  const r = evalC(cond.r, env, func)
  switch (cond.op) {
    case '<': return l < r
    case '<=': return l <= r
    case '>': return l > r
    case '>=': return l >= r
    case '==': return l === r
    case '!=': return l !== r
    default: throw new Error(`solver: unsupported comparison ${cond.op}`)
  }
}

function callFunction(func: NonNullable<ParsedProgram['func']>, arg: number): number {
  const env = new Map<string, number>()
  env.set(func.param, arg)
  if (evalCondC(func.guardCond, env, func)) {
    return evalC(func.guardReturn, env, func)
  }
  return evalC(func.finalReturn, env, func)
}

export function solveCodeProgram(codeText: string): number {
  const program = parseProgram(codeText)
  const env = new Map<string, number>()
  for (const decl of program.decls) env.set(decl.name, decl.value)
  let steps = 0
  const tick = () => {
    steps += 1
    if (steps > SOLVER_STEP_LIMIT) throw new Error('solver: program exceeded the step limit')
  }
  const exec = (stmts: CStmt[]): void => {
    for (const stmt of stmts) {
      tick()
      if (stmt.k === 'assign') env.set(stmt.name, evalC(stmt.rhs, env, program.func))
      else if (stmt.k === 'while') {
        while (evalCondC(stmt.cond, env, program.func)) {
          tick()
          exec(stmt.body)
        }
      } else if (stmt.k === 'if') {
        if (evalCondC(stmt.cond, env, program.func)) exec(stmt.then)
        else exec(stmt.else)
      } else if (stmt.k === 'for') {
        for (let i = stmt.from; i <= stmt.to; i += 1) {
          tick()
          env.set(stmt.name, i)
          exec(stmt.body)
        }
      } else {
        throw new Error('solver: return outside a function')
      }
    }
  }
  exec(program.body)
  return evalC(program.print, env, program.func)
}

// ---------------------------------------------------------------------------
// Concept solver: re-lookup against the curated registry.
// ---------------------------------------------------------------------------

function normalizeConcept(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface ConceptSolveResult {
  agrees: boolean
  detail: string
  matchedRowId: string | null
}

export function solveConceptQuestion(input: {
  templateId: string
  stem: string
  options: { A: string; B: string; C: string; D: string }
  correctAnswer: string
}): ConceptSolveResult {
  const spec = CONCEPT_TEMPLATE_SPECS.find((entry) => entry.id === input.templateId)
  if (!spec) {
    return { agrees: false, detail: `unknown concept template ${input.templateId}`, matchedRowId: null }
  }
  const normalizedStem = normalizeConcept(input.stem)
  const row = spec.rows.find((entry) =>
    entry.stems.some((phrasing) => {
      const normalized = normalizeConcept(phrasing)
      // Match on the stable leading clause (numbers/names may vary).
      return normalizedStem === normalized
    }),
  )
  if (!row) {
    return { agrees: false, detail: 'stem does not match any registered concept phrasing', matchedRowId: null }
  }
  const canonical = normalizeConcept(row.correct)
  const matchingLetter = (['A', 'B', 'C', 'D'] as const).find((letter) => {
    const option = input.options[letter]
    return option !== undefined && normalizeConcept(option) === canonical
  })
  if (!matchingLetter) {
    return { agrees: false, detail: 'no option matches the registry canonical answer', matchedRowId: row.id }
  }
  if (matchingLetter !== input.correctAnswer) {
    return {
      agrees: false,
      detail: `registry says ${matchingLetter}, stamped answer is ${input.correctAnswer}`,
      matchedRowId: row.id,
    }
  }
  const others = (['A', 'B', 'C', 'D'] as const)
    .filter((letter) => letter !== matchingLetter)
    .map((letter) => normalizeConcept(input.options[letter]))
  const misconceptions = new Set(row.misconceptions.map((m) => normalizeConcept(m.text)))
  const allDistractorsRegistered = others.every((text) => misconceptions.has(text))
  if (!allDistractorsRegistered) {
    return { agrees: false, detail: 'a distractor is not a registered misconception', matchedRowId: row.id }
  }
  return { agrees: true, detail: 'registry lookup confirms the canonical answer and distractors', matchedRowId: row.id }
}

// ---------------------------------------------------------------------------
// Dispatch used by the service stage gates
// ---------------------------------------------------------------------------

export function difficultyRank(difficulty: CandidateDifficulty): number {
  return difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3
}
