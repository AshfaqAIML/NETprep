/**
 * Code-question template specs (Prompt 13 — "code-based questions").
 *
 * Each program is authored as a small structured IR. The engine renders the
 * IR to C-like pseudocode for the question snippet, executes it with an IR
 * interpreter, and independently the solver (solver.ts) re-parses and
 * re-executes the RENDERED TEXT with its own recursive-descent interpreter —
 * two independent execution engines must agree before a candidate passes.
 *
 * The stored verification evidence is the harness contract used by the CLI
 * validator ({kind:'code'}); the JS translation mirrors integer semantics via
 * Math.floor division (all programs keep non-negative values).
 */

import type { CandidateDifficulty, ExpansionResponseType, TemplateTopic } from './templates'
import type { SeededRandom } from './rng'

// ---------------------------------------------------------------------------
// IR
// ---------------------------------------------------------------------------

export type CodeExpr =
  | number
  | { kind: 'var'; name: string }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/' | '%'; left: CodeExpr; right: CodeExpr }

export type CodeCond =
  | { kind: 'cmp'; op: '<' | '<=' | '>' | '>=' | '==' | '!='; left: CodeExpr; right: CodeExpr }

export type CodeStmt =
  | { op: 'assign'; target: string; rhs: CodeExpr }
  | { op: 'while'; cond: CodeCond; body: CodeStmt[] }
  | { op: 'if'; cond: CodeCond; then: CodeStmt[]; else?: CodeStmt[] }
  | { op: 'for'; var: string; from: number; to: number; body: CodeStmt[] }

export interface CodeProgram {
  /** Variable initializers, rendered as `int name = value;` declarations. */
  decls: Array<{ name: string; value: number }>
  body: CodeStmt[]
  /** The single printed expression at program end. */
  print: CodeExpr
  /** The variable the printed expression is based on. */
  printVar: string
}

export interface CodeInstantiation {
  program: CodeProgram
  codeText: string
  jsTranslation: string
  answer: number
  steps: string[]
  /** Distractor mutations: small program edits with their own outputs. */
  mutations: Array<{ label: string; output: number }>
}

export interface CodeTemplateSpec {
  id: string
  title: string
  description: string
  responseTypes: readonly ExpansionResponseType[]
  anchorTags: readonly string[]
  topics: readonly TemplateTopic[]
  minCount: number
  maxCount: number
  buildProgram?(rng: SeededRandom, difficulty: CandidateDifficulty): CodeProgram
}

// ---------------------------------------------------------------------------
// IR interpreter (generator side). The solver's C-text interpreter is the
// independent implementation; this one walks the IR directly.
// ---------------------------------------------------------------------------

export function evalExpr(expr: CodeExpr, vars: Map<string, number>): number {
  if (typeof expr === 'number') return expr
  if (expr.kind === 'var') {
    const value = vars.get(expr.name)
    if (value === undefined) throw new Error(`undefined variable ${expr.name}`)
    return value
  }
  const left = evalExpr(expr.left, vars)
  const right = evalExpr(expr.right, vars)
  switch (expr.op) {
    case '+': return left + right
    case '-': return left - right
    case '*': return left * right
    case '/': return Math.floor(left / right)
    case '%': return left % right
    default: throw new Error(`unsupported operator ${String(expr.op)}`)
  }
}

export function evalCond(cond: CodeCond, vars: Map<string, number>): boolean {
  const left = evalExpr(cond.left, vars)
  const right = evalExpr(cond.right, vars)
  switch (cond.op) {
    case '<': return left < right
    case '<=': return left <= right
    case '>': return left > right
    case '>=': return left >= right
    case '==': return left === right
    case '!=': return left !== right
    default: throw new Error(`unsupported comparison ${String(cond.op)}`)
  }
}

const STEP_LIMIT = 10_000

/** Execute the IR, returning the final value of the printed expression. */
export function runProgram(program: CodeProgram): number {
  const vars = new Map<string, number>()
  for (const decl of program.decls) vars.set(decl.name, decl.value)
  let steps = 0
  const tick = () => {
    steps += 1
    if (steps > STEP_LIMIT) throw new Error('program exceeded the step limit')
  }
  const exec = (stmts: CodeStmt[]): void => {
    for (const stmt of stmts) {
      tick()
      if (stmt.op === 'assign') {
        vars.set(stmt.target, evalExpr(stmt.rhs, vars))
      } else if (stmt.op === 'while') {
        while (evalCond(stmt.cond, vars)) {
          tick()
          exec(stmt.body)
        }
      } else if (stmt.op === 'if') {
        if (evalCond(stmt.cond, vars)) exec(stmt.then)
        else if (stmt.else) exec(stmt.else)
      } else {
        for (let i = stmt.from; i <= stmt.to; i += 1) {
          tick()
          vars.set(stmt.var, i)
          exec(stmt.body)
        }
      }
    }
  }
  exec(program.body)
  return evalExpr(program.print, vars)
}

// ---------------------------------------------------------------------------
// Renderers (C-like pseudocode and the JS evidence translation)
// ---------------------------------------------------------------------------

const renderExpr = (expr: CodeExpr): string => {
  if (typeof expr === 'number') return String(expr)
  if (expr.kind === 'var') return expr.name
  return `(${renderExpr(expr.left)} ${expr.op} ${renderExpr(expr.right)})`
}

const renderCond = (cond: CodeCond): string =>
  `(${renderExpr(cond.left)} ${cond.op} ${renderExpr(cond.right)})`

export function renderProgramC(program: CodeProgram): string {
  const lines: string[] = []
  const pad = (depth: number) => '    '.repeat(depth)
  const emit = (stmts: CodeStmt[], depth: number): void => {
    for (const stmt of stmts) {
      if (stmt.op === 'assign') {
        lines.push(`${pad(depth)}${stmt.target} = ${renderExpr(stmt.rhs)};`)
      } else if (stmt.op === 'while') {
        lines.push(`${pad(depth)}while ${renderCond(stmt.cond)} {`)
        emit(stmt.body, depth + 1)
        lines.push(`${pad(depth)}}`)
      } else if (stmt.op === 'if') {
        lines.push(`${pad(depth)}if ${renderCond(stmt.cond)} {`)
        emit(stmt.then, depth + 1)
        if (stmt.else) {
          lines.push(`${pad(depth)}} else {`)
          emit(stmt.else, depth + 1)
        }
        lines.push(`${pad(depth)}}`)
      } else {
        lines.push(`${pad(depth)}for (int ${stmt.var} = ${stmt.from}; ${stmt.var} <= ${stmt.to}; ${stmt.var} = ${stmt.var} + 1) {`)
        emit(stmt.body, depth + 1)
        lines.push(`${pad(depth)}}`)
      }
    }
  }
  for (const decl of program.decls) lines.push(`int ${decl.name} = ${decl.value};`)
  emit(program.body, 0)
  lines.push(`printf("%d\\n", ${renderExpr(program.print)});`)
  return lines.join('\n')
}

const jsExpr = (expr: CodeExpr): string => {
  if (typeof expr === 'number') return String(expr)
  if (expr.kind === 'var') return expr.name
  if (expr.op === '/') {
    return `Math.floor(${jsExpr(expr.left)} / ${jsExpr(expr.right)})`
  }
  return `(${jsExpr(expr.left)} ${expr.op} ${jsExpr(expr.right)})`
}

/** JS translation used as CLI-runnable verification evidence. */
export function renderProgramJs(program: CodeProgram): string {
  const lines: string[] = ['"use strict";']
  for (const decl of program.decls) lines.push(`let ${decl.name} = ${decl.value};`)
  const emit = (stmts: CodeStmt[]): void => {
    for (const stmt of stmts) {
      if (stmt.op === 'assign') {
        lines.push(`${stmt.target} = ${jsExpr(stmt.rhs)};`)
      } else if (stmt.op === 'while') {
        lines.push(`while (${renderCond(stmt.cond).slice(1, -1)}) {`)
        emit(stmt.body)
        lines.push('}')
      } else if (stmt.op === 'if') {
        lines.push(`if (${renderCond(stmt.cond).slice(1, -1)}) {`)
        emit(stmt.then)
        lines.push('}')
      } else {
        lines.push(`for (let ${stmt.var} = ${stmt.from}; ${stmt.var} <= ${stmt.to}; ${stmt.var} = ${stmt.var} + 1) {`)
        emit(stmt.body)
        lines.push('}')
      }
    }
  }
  emit(program.body)
  lines.push(`console.log(${jsExpr(program.print)});`)
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Mutation engine: plausible wrong outputs from small program edits
// ---------------------------------------------------------------------------

export function withCondBound(program: CodeProgram, mutate: (op: string) => string): CodeProgram {
  const clone: CodeProgram = { ...program, body: [] }
  clone.body = program.body.map((stmt) => {
    if (stmt.op !== 'while') return stmt
    const cond = stmt.cond
    if (cond.kind !== 'cmp') return stmt
    return { ...stmt, cond: { ...cond, op: mutate(cond.op) as typeof cond.op } }
  })
  return clone
}

export function withDivisor(program: CodeProgram, delta: number): CodeProgram {
  const map = (stmts: CodeStmt[]): CodeStmt[] =>
    stmts.map((stmt) => {
      if (stmt.op === 'while') return { ...stmt, body: map(stmt.body) }
      if (stmt.op === 'if') return { ...stmt, then: map(stmt.then) }
      if (stmt.op === 'for') return { ...stmt, body: map(stmt.body) }
      if (stmt.op !== 'assign') return stmt
      const rhs = stmt.rhs
      if (typeof rhs !== 'object' || rhs.kind !== 'bin' || rhs.op !== '/') return stmt
      const right = typeof rhs.right === 'number' ? rhs.right + delta : rhs.right
      return { ...stmt, rhs: { ...rhs, right } }
    })
  return { ...program, body: map(program.body) }
}

export function withInit(program: CodeProgram, name: string, delta: number): CodeProgram {
  return {
    ...program,
    decls: program.decls.map((decl) =>
      decl.name === name ? { ...decl, value: decl.value + delta } : decl,
    ),
  }
}

// ---------------------------------------------------------------------------
// The five program families
// ---------------------------------------------------------------------------

const programTopicsUgc = (topicName: string, subtopic: string): TemplateTopic => ({
  family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
  paper: 'II', syllabusUnit: 'P2-U03', gateSection: null,
  subject: 'Computer Science & Applications', topicName, subtopic, marks: 2,
  taxonomyId: 'UGC-P2-CS87-U03',
})

const programTopicsGateCs = (topicName: string, subtopic: string): TemplateTopic => ({
  family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-cs-original',
  paper: 'I', syllabusUnit: null, gateSection: 'computer-science',
  subject: 'Computer Science & Information Technology', topicName, subtopic, marks: 2,
  taxonomyId: 'GATE-CS-S04',
})

// 1. while-loop accumulation ------------------------------------------------

const loopTrace: CodeTemplateSpec = {
  id: 'code-loop-trace',
  title: 'While-loop trace',
  description:
    'A counter-controlled while loop with arithmetic updates; the loop body composes over 2-4 iterations.',
  responseTypes: ['single'],
  anchorTags: ['c-programming', 'while-loop', 'loop-trace'],
  minCount: 1,
  maxCount: 25,
  topics: [
    programTopicsUgc('Programming in C: Iterative Constructs', 'while-loop'),
    programTopicsGateCs('Programming and Data Structures: Iteration', 'while-loop'),
  ],
  buildProgram(rng, difficulty) {
    const divisor = difficulty === 'easy' ? rng.pick([3, 4]) : rng.pick([4, 5, 6])
    const start = difficulty === 'hard' ? rng.int(60, 99) : rng.int(25, 59)
    const body: CodeStmt[] = [
      { op: 'assign', target: 's', rhs: { kind: 'bin', op: '+', left: { kind: 'var', name: 's' }, right: { kind: 'bin', op: '%', left: { kind: 'var', name: 'x' }, right: divisor } } },
      { op: 'assign', target: 'x', rhs: { kind: 'bin', op: '/', left: { kind: 'var', name: 'x' }, right: divisor } },
    ]
    return {
      decls: [
        { name: 's', value: 0 },
        { name: 'x', value: start },
      ],
      body: [{ op: 'while', cond: { kind: 'cmp', op: '>', left: { kind: 'var', name: 'x' }, right: 1 }, body }],
      print: { kind: 'var', name: 's' },
      printVar: 's',
    }
  },
}

// 2. for-loop with a conditional accumulator --------------------------------

const conditionalSum: CodeTemplateSpec = {
  id: 'code-conditional-sum',
  title: 'For-loop conditional sum',
  description:
    'A for loop over 1..n that adds i (easy/medium) or i*i (hard) when i matches a divisibility condition.',
  responseTypes: ['single'],
  anchorTags: ['c-programming', 'for-loop', 'conditional-sum'],
  minCount: 1,
  maxCount: 25,
  topics: [
    programTopicsUgc('Programming in C: Loops and Conditions', 'for-loop'),
    programTopicsGateCs('Programming and Data Structures: Loops', 'for-loop'),
  ],
  buildProgram(rng, difficulty) {
    const n = difficulty === 'easy' ? rng.int(6, 9) : rng.int(9, 14)
    const mod = difficulty === 'hard' ? rng.pick([4, 5]) : rng.pick([2, 3])
    const addend: CodeExpr = difficulty === 'hard'
      ? { kind: 'bin', op: '*', left: { kind: 'var', name: 'i' }, right: { kind: 'var', name: 'i' } }
      : { kind: 'var', name: 'i' }
    const body: CodeStmt[] = [
      {
        op: 'if',
        cond: { kind: 'cmp', op: '==', left: { kind: 'bin', op: '%', left: { kind: 'var', name: 'i' }, right: mod }, right: 0 },
        then: [{ op: 'assign', target: 's', rhs: { kind: 'bin', op: '+', left: { kind: 'var', name: 's' }, right: addend } }],
      },
    ]
    return {
      decls: [{ name: 's', value: 0 }],
      body: [{ op: 'for', var: 'i', from: 1, to: n, body }],
      print: { kind: 'var', name: 's' },
      printVar: 's',
    }
  },
}

// 3. nested loop pair counting ---------------------------------------------

const nestedLoopCount: CodeTemplateSpec = {
  id: 'code-nested-loop-count',
  title: 'Nested-loop iteration count',
  description:
    'Nested for loops counting qualifying pairs; harder tiers deepen the condition.',
  responseTypes: ['single'],
  anchorTags: ['c-programming', 'nested-loops', 'loop-count'],
  minCount: 1,
  maxCount: 25,
  topics: [
    programTopicsUgc('Programming in C: Nested Loops', 'nested-loops'),
    programTopicsGateCs('Programming and Data Structures: Nested Loops', 'nested-loops'),
  ],
  buildProgram(rng, difficulty) {
    const n = difficulty === 'easy' ? rng.int(4, 6) : rng.int(5, 8)
    const m = difficulty === 'hard' ? rng.int(2, n - 1) : n
    const gap = difficulty === 'hard' ? rng.pick([1, 2]) : 0
    const innerCond: CodeCond = gap === 0
      ? { kind: 'cmp', op: '<', left: { kind: 'var', name: 'j' }, right: { kind: 'var', name: 'i' } }
      : { kind: 'cmp', op: '<=', left: { kind: 'var', name: 'j' }, right: { kind: 'bin', op: '-', left: { kind: 'var', name: 'i' }, right: gap } }
    const inner: CodeStmt[] = [
      { op: 'if', cond: innerCond, then: [{ op: 'assign', target: 'c', rhs: { kind: 'bin', op: '+', left: { kind: 'var', name: 'c' }, right: 1 } }] },
    ]
    return {
      decls: [{ name: 'c', value: 0 }],
      body: [
        { op: 'for', var: 'i', from: 1, to: n, body: [{ op: 'for', var: 'j', from: 1, to: m, body: inner }] },
      ],
      print: { kind: 'var', name: 'c' },
      printVar: 'c',
    }
  },
}

// 4. digit manipulation ------------------------------------------------------

const digitManipulation: CodeTemplateSpec = {
  id: 'code-digit-manipulation',
  title: 'Digit manipulation loop',
  description:
    'A while loop that consumes a number digit by digit, accumulating a per-digit transform.',
  responseTypes: ['single'],
  anchorTags: ['c-programming', 'digit-manipulation', 'while-loop'],
  minCount: 1,
  maxCount: 25,
  topics: [
    programTopicsUgc('Programming in C: Digit Processing', 'digit-manipulation'),
    programTopicsGateCs('Programming and Data Structures: Arithmetic on Integers', 'digit-manipulation'),
  ],
  buildProgram(rng, difficulty) {
    const digits = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : 4
    let start = rng.int(1, 9)
    for (let i = 1; i < digits; i += 1) start = start * 10 + rng.int(0, 9)
    const weight = difficulty === 'hard' ? rng.pick([3, 4]) : rng.pick([1, 2])
    const divisor = 10
    const body: CodeStmt[] = [
      { op: 'assign', target: 'd', rhs: { kind: 'bin', op: '%', left: { kind: 'var', name: 'n' }, right: divisor } },
      { op: 'assign', target: 's', rhs: { kind: 'bin', op: '+', left: { kind: 'var', name: 's' }, right: { kind: 'bin', op: '*', left: { kind: 'var', name: 'd' }, right: weight } } },
      { op: 'assign', target: 'n', rhs: { kind: 'bin', op: '/', left: { kind: 'var', name: 'n' }, right: divisor } },
    ]
    return {
      decls: [
        { name: 's', value: 0 },
        { name: 'd', value: 0 },
        { name: 'n', value: start },
      ],
      body: [{ op: 'while', cond: { kind: 'cmp', op: '>', left: { kind: 'var', name: 'n' }, right: 0 }, body }],
      print: { kind: 'var', name: 's' },
      printVar: 's',
    }
  },
}

// 5. recursion trace ----------------------------------------------------------
//
// The recursion family is a first-class fixed shape rather than a walker-IR
// program: the renderer emits one self-recursive function plus a printf call,
// and both interpreters (engine-side iterative runner; solver-side C parser
// with a call stack) execute it independently.

export interface RecursionProgram {
  /** Recurrence: f(n) = n + f(n - step) for n > base; f(n) = baseValue below. */
  base: number
  baseValue: number
  step: number
  /** The argument printed: printf("%d\n", f(k)); */
  k: number
}

export function runRecursion(program: RecursionProgram): number {
  let total = 0
  let current = program.k
  let guard = 0
  while (current > program.base) {
    total += current
    current -= program.step
    guard += 1
    if (guard > 100) throw new Error('recursion exceeded the depth limit')
  }
  return total + program.baseValue
}

export function renderRecursionC(program: RecursionProgram): string {
  const lines = [
    'int f(int n) {',
    `    if (n <= ${program.base}) {`,
    `        return ${program.baseValue};`,
    '    }',
    `    return n + f(n - ${program.step});`,
    '}',
    `printf("%d\\n", f(${program.k}));`,
  ]
  return lines.join('\n')
}

export function renderRecursionJs(program: RecursionProgram): string {
  const lines = [
    '"use strict";',
    'function f(n) {',
    `    if (n <= ${program.base}) {`,
    `        return ${program.baseValue};`,
    '    }',
    `    return n + f(n - ${program.step});`,
    '}',
    `console.log(f(${program.k}));`,
  ]
  return lines.join('\n')
}

const recursionTrace: CodeTemplateSpec = {
  id: 'code-recursion-trace',
  title: 'Recursion trace',
  description:
    'A single self-recursive function with an arithmetic return; the trace stays shallow (k <= 8).',
  responseTypes: ['single'],
  anchorTags: ['c-programming', 'recursion', 'recursive-function'],
  minCount: 1,
  maxCount: 25,
  topics: [
    programTopicsUgc('Programming in C: Recursion', 'recursion'),
    programTopicsGateCs('Programming and Data Structures: Recursion', 'recursion'),
  ],
}

export function buildRecursionProgram(rng: SeededRandom, difficulty: CandidateDifficulty): RecursionProgram {
  const step = difficulty === 'hard' ? 2 : 1
  const k = difficulty === 'easy' ? rng.int(3, 5) : rng.int(4, 8)
  const base = difficulty === 'hard' ? rng.pick([0, 1]) : rng.pick([1, 2])
  return { base, baseValue: base, step, k }
}

export const CODE_TEMPLATE_SPECS: readonly CodeTemplateSpec[] = [
  loopTrace,
  conditionalSum,
  nestedLoopCount,
  digitManipulation,
  recursionTrace,
]

export const RECURSION_TEMPLATE_ID = 'code-recursion-trace'
