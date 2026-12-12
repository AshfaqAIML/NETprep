/**
 * Virtual scientific calculator engine (Prompt 6, register rule GC-14).
 *
 * The GATE 2027 information brochure (§7.3) provides a virtual scientific
 * calculator on screen and prohibits personal calculators. This engine backs
 * the on-screen calculator panel; it is deliberately implemented as a
 * tokenizer + shunting-yard + stack evaluator so no string is ever passed to
 * `eval` or the `Function` constructor — the same expression either
 * evaluates arithmetically or fails with a typed error.
 *
 * Angle mode: GATE-style DEG/RAD toggle. Trigonometric functions convert
 * degrees to radians before applying; inverse trigonometric functions return
 * degrees in DEG mode. Everything else is unitless.
 *
 * The engine is pure and has no React or DOM dependency, so it is directly
 * unit-testable (tests/unit/cbt-interface.test.ts).
 */

export type CalcAngleMode = 'deg' | 'rad'

export type CalcToken =
  | { type: 'number'; value: number }
  | { type: 'constant'; name: 'pi' | 'e' }
  | { type: 'operator'; name: '+' | '-' | '*' | '/' | '^' | 'u-' | 'u+' }
  | { type: 'function'; name: CalcFunctionName }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'postfix'; name: '%' | '!' }

export type CalcFunctionName =
  | 'sin'
  | 'cos'
  | 'tan'
  | 'asin'
  | 'acos'
  | 'atan'
  | 'ln'
  | 'log'
  | 'exp'
  | 'tenpow'
  | 'sqrt'

export type CalcResult =
  | { ok: true; value: number }
  | { ok: false; error: string }

const FUNCTIONS: ReadonlySet<CalcFunctionName> = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'ln',
  'log',
  'exp',
  'tenpow',
  'sqrt',
])

/** Operator precedence for the shunting-yard algorithm. */
const PRECEDENCE: Record<string, number> = {
  '+': 1,
  '-': 1,
  '*': 2,
  '/': 2,
  'u-': 3,
  'u+': 3,
  '^': 4,
}

/** Operators evaluated left-associatively; unary and power are right-associative. */
const RIGHT_ASSOCIATIVE = new Set(['^', 'u-', 'u+'])

/**
 * Tokenize a calculator expression. Whitespace is ignored. Every unknown
 * character is a hard error, which is what makes this safe: no arbitrary
 * code can ever reach an evaluation step.
 */
export function tokenize(input: string): CalcToken[] | { error: string } {
  const tokens: CalcToken[] = []
  let index = 0

  while (index < input.length) {
    const char = input[index]

    if (char === ' ' || char === '\t' || char === '\n') {
      index += 1
      continue
    }

    if (/[0-9.]/.test(char)) {
      let digits = ''
      let dots = 0
      while (index < input.length && /[0-9.]/.test(input[index])) {
        if (input[index] === '.') dots += 1
        digits += input[index]
        index += 1
      }
      if (dots > 1) return { error: 'Invalid number' }
      const value = Number(digits)
      if (!Number.isFinite(value)) return { error: 'Invalid number' }
      tokens.push({ type: 'number', value })
      continue
    }

    if (/[a-z]/i.test(char)) {
      let name = ''
      while (index < input.length && /[a-z0-9]/i.test(input[index])) {
        name += input[index].toLowerCase()
        index += 1
      }
      if (name === 'pi') {
        tokens.push({ type: 'constant', name: 'pi' })
        continue
      }
      if (name === 'e') {
        tokens.push({ type: 'constant', name: 'e' })
        continue
      }
      if (FUNCTIONS.has(name as CalcFunctionName)) {
        tokens.push({ type: 'function', name: name as CalcFunctionName })
        continue
      }
      return { error: `Unknown input "${name}"` }
    }

    index += 1
    switch (char) {
      case '+':
      case '-':
      case '*':
      case '/':
      case '^':
        tokens.push({ type: 'operator', name: char })
        break
      case '(':
        tokens.push({ type: 'lparen' })
        break
      case ')':
        tokens.push({ type: 'rparen' })
        break
      case '%':
      case '!':
        tokens.push({ type: 'postfix', name: char })
        break
      default:
        return { error: `Unknown input "${char}"` }
    }
  }

  return tokens
}

function toRpn(
  tokens: CalcToken[],
): CalcToken[] | { error: string } {
  const output: CalcToken[] = []
  const stack: CalcToken[] = []
  let previous: CalcToken | null = null

  /** A +/− is unary at the start, after (, after an operator or a function. */
  const isUnary = (
    token: CalcToken,
  ): token is CalcToken & { type: 'operator'; name: '-' | '+' } => {
    if (token.type !== 'operator' || (token.name !== '-' && token.name !== '+')) {
      return false
    }
    if (
      previous === null ||
      previous.type === 'lparen' ||
      previous.type === 'operator' ||
      previous.type === 'function'
    ) {
      return true
    }
    return false
  }

  for (const rawToken of tokens) {
    const token: CalcToken = isUnary(rawToken)
      ? ({ type: 'operator', name: rawToken.name === '-' ? 'u-' : 'u+' } as CalcToken)
      : rawToken

    switch (token.type) {
      case 'number':
      case 'constant':
        output.push(token)
        break
      case 'function':
        stack.push(token)
        break
      case 'operator': {
        while (stack.length > 0) {
          const top = stack[stack.length - 1]
          if (
            top.type === 'operator' &&
            (PRECEDENCE[top.name] > PRECEDENCE[token.name] ||
              (PRECEDENCE[top.name] === PRECEDENCE[token.name] &&
                !RIGHT_ASSOCIATIVE.has(token.name)))
          ) {
            output.push(stack.pop() as CalcToken)
          } else {
            break
          }
        }
        stack.push(token)
        break
      }
      case 'postfix':
        output.push(token)
        break
      case 'lparen':
        stack.push(token)
        break
      case 'rparen': {
        let matched = false
        while (stack.length > 0) {
          const top = stack.pop() as CalcToken
          if (top.type === 'lparen') {
            matched = true
            break
          }
          output.push(top)
        }
        if (!matched) return { error: 'Mismatched parentheses' }
        // A function call ends with its closing parenthesis: pop the
        // function onto the output so it applies before any operator that
        // follows (e.g. tenpow(11)^4).
        const top = stack[stack.length - 1]
        if (top && top.type === 'function') {
          output.push(stack.pop() as CalcToken)
        }
        break
      }
    }
    previous = token
  }

  while (stack.length > 0) {
    const top = stack.pop() as CalcToken
    if (top.type === 'lparen' || top.type === 'rparen') {
      return { error: 'Mismatched parentheses' }
    }
    output.push(top)
  }

  return output
}

function factorial(n: number): number | { error: string } {
  if (n < 0 || !Number.isInteger(n)) {
    return { error: 'Factorial needs a non-negative integer' }
  }
  if (n > 170) return { error: 'Factorial is too large' }
  let result = 1
  for (let i = 2; i <= n; i += 1) result *= i
  return result
}

function applyFunction(
  name: CalcFunctionName,
  argument: number,
  mode: CalcAngleMode,
): number | { error: string } {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180
  const fromRadians = (radians: number) => (radians * 180) / Math.PI

  switch (name) {
    case 'sin':
      return cleanTrig(clean(Math.sin(mode === 'deg' ? toRadians(argument) : argument)))
    case 'cos':
      return cleanTrig(clean(Math.cos(mode === 'deg' ? toRadians(argument) : argument)))
    case 'tan': {
      const radians = mode === 'deg' ? toRadians(argument) : argument
      if (Math.abs(Math.cos(radians)) < 1e-12) {
        return { error: 'Undefined tangent' }
      }
      return cleanTrig(clean(Math.tan(radians)))
    }
    case 'asin':
      if (argument < -1 || argument > 1) return { error: 'Undefined inverse sine' }
      return mode === 'deg'
        ? cleanTrig(fromRadians(Math.asin(argument)))
        : Math.asin(argument)
    case 'acos':
      if (argument < -1 || argument > 1) return { error: 'Undefined inverse cosine' }
      return mode === 'deg'
        ? cleanTrig(fromRadians(Math.acos(argument)))
        : Math.acos(argument)
    case 'atan':
      return mode === 'deg'
        ? cleanTrig(fromRadians(Math.atan(argument)))
        : Math.atan(argument)
    case 'ln':
      if (argument <= 0) return { error: 'Logarithm needs a positive value' }
      return Math.log(argument)
    case 'log':
      if (argument <= 0) return { error: 'Logarithm needs a positive value' }
      return Math.log10(argument)
    case 'exp':
      return Math.exp(argument)
    case 'tenpow':
      return Math.pow(10, argument)
    case 'sqrt':
      if (argument < 0) return { error: 'Square root needs a non-negative value' }
      return Math.sqrt(argument)
  }
}

/** Collapse degree-conversion float noise into the exact value. */
function clean(value: number): number {
  if (Math.abs(value) < 1e-12) return 0
  return value
}

/** Round away trigonometric float noise (cos(60°) = 0.5, not 0.5000000000000001). */
function cleanTrig(value: number): number {
  const rounded = Number(value.toPrecision(12))
  return Number.isFinite(rounded) ? rounded : value
}

function applyOperator(
  name: '+' | '-' | '*' | '/' | '^' | 'u-' | 'u+',
  left: number,
  right: number,
): number | { error: string } {
  switch (name) {
    case '+':
      return left + right
    case '-':
      return left - right
    case '*':
      return left * right
    case '/':
      if (right === 0) return { error: 'Division by zero' }
      return left / right
    case '^': {
      const value = Math.pow(left, right)
      if (!Number.isFinite(value)) return { error: 'Result is too large' }
      return value
    }
    case 'u-':
      return -right
    case 'u+':
      return right
  }
}

function evaluateRpn(
  rpn: CalcToken[],
  mode: CalcAngleMode,
): number | { error: string } {
  const stack: number[] = []

  for (const token of rpn) {
    switch (token.type) {
      case 'number':
        stack.push(token.value)
        break
      case 'constant':
        stack.push(token.name === 'pi' ? Math.PI : Math.E)
        break
      case 'postfix': {
        const operand = stack.pop()
        if (operand === undefined) return { error: 'Incomplete expression' }
        if (token.name === '%') {
          stack.push(operand / 100)
        } else {
          const result = factorial(operand)
          if (typeof result === 'object') return result
          stack.push(result)
        }
        break
      }
      case 'operator': {
        // Unary operators consume a single operand.
        if (token.name === 'u-' || token.name === 'u+') {
          const operand = stack.pop()
          if (operand === undefined) return { error: 'Incomplete expression' }
          const result = applyOperator(token.name, 0, operand)
          if (typeof result === 'object') return result
          stack.push(result)
          break
        }
        const right = stack.pop()
        const left = stack.pop()
        if (left === undefined || right === undefined) {
          return { error: 'Incomplete expression' }
        }
        const result = applyOperator(token.name, left, right)
        if (typeof result === 'object') return result
        stack.push(result)
        break
      }
      case 'function': {
        const argument = stack.pop()
        if (argument === undefined) return { error: 'Incomplete expression' }
        const result = applyFunction(token.name, argument, mode)
        if (typeof result === 'object') return result
        stack.push(result)
        break
      }
      case 'lparen':
      case 'rparen':
        return { error: 'Mismatched parentheses' }
    }
  }

  if (stack.length !== 1) return { error: 'Incomplete expression' }
  const value = stack[0]
  if (!Number.isFinite(value)) return { error: 'Result is out of range' }
  return value
}

/**
 * Evaluate a calculator expression in the given angle mode. Either the
 * arithmetic result or a user-presentable error — never an exception and
 * never arbitrary evaluation.
 */
export function evaluateCalculator(
  expression: string,
  mode: CalcAngleMode = 'deg',
): CalcResult {
  const trimmed = expression.trim()
  if (trimmed === '') return { ok: false, error: 'Empty expression' }
  if (trimmed.length > 200) return { ok: false, error: 'Expression is too long' }

  const tokens = tokenize(trimmed)
  if ('error' in tokens) return { ok: false, error: tokens.error }

  const rpn = toRpn(tokens)
  if ('error' in rpn) return { ok: false, error: rpn.error }

  const value = evaluateRpn(rpn, mode)
  if (typeof value === 'object') return { ok: false, error: value.error }
  return { ok: true, value }
}

/**
 * Format a calculator result for the display: up to 10 significant digits,
 * trailing zeros collapsed, exponential notation for extreme magnitudes —
 * mirroring how physical scientific calculators present values.
 */
export function formatCalculatorValue(value: number): string {
  if (!Number.isFinite(value)) return 'Error'
  if (value === 0) return '0'

  const abs = Math.abs(value)
  if (abs >= 1e12 || abs < 1e-9) {
    return value.toExponential(6).replace(/\.?0+e/, 'e')
  }

  return String(Number(value.toPrecision(10)))
}
