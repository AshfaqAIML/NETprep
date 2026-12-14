/**
 * Question verification service (Prompt 9).
 *
 * The executable answer-verification harness that backs the bank
 * administration workflow. Two kinds of checks live here:
 *
 *  1. Structural validation (`validateQuestionStructure`) — required fields,
 *     option count, correct-answer existence per response type, NAT key
 *     validation, explanation quality, presentation consistency, source and
 *     rights metadata, syllabus mapping. This is the "technical validation"
 *     stage of the editorial workflow.
 *
 *  2. Executable verification (`runExecutableVerification`) — independent
 *     re-computation of computed answers: math expressions, SQL results,
 *     DFA simulations, graph algorithms and Boolean truth tables. This is the
 *     "answer verification" stage. The `code` kind (running an authored
 *     program) intentionally stays in the CLI validator only — an HTTP
 *     endpoint never spawns authored processes.
 *
 * The module is pure TypeScript with no database imports so the CLI
 * validator, unit tests and API routes all share one implementation.
 */

import { z } from 'zod'

// ---------------------------------------------------------------------------
// Verification metadata schema (runtime shape of authored evidence)
// ---------------------------------------------------------------------------

export const verificationSchema = z.object({
  note: z.string().optional(),
  /** Optional normalized string that must occur in the correct option. */
  answerMatch: z.string().optional(),
}) .and(z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('math'),
    expression: z.string().min(1),
    expected: z.number(),
    tolerance: z.number().min(0).optional(),
  }),
  z.object({
    kind: z.literal('code'),
    language: z.enum(['javascript', 'python']),
    code: z.string().min(1),
    expectedOutput: z.string(),
  }),
  z.object({
    kind: z.literal('sql'),
    schema: z.string().min(1),
    query: z.string().min(1),
    expectedRows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))),
  }),
  z.object({
    kind: z.literal('dfa'),
    states: z.array(z.string().min(1)).min(1),
    alphabet: z.array(z.string().min(1)).min(1),
    start: z.string(),
    accept: z.array(z.string()),
    transitions: z.record(z.string(), z.record(z.string(), z.string())),
    tests: z.array(
      z.object({ input: z.string(), accepted: z.boolean() }),
    ).min(1),
  }),
  z.object({
    kind: z.literal('graph'),
    directed: z.boolean().optional(),
    vertices: z.array(z.string().min(1)).min(1),
    edges: z.array(
      z.object({
        from: z.string(),
        to: z.string(),
        weight: z.number().optional(),
      }),
    ),
    check: z.discriminatedUnion('type', [
      z.object({ type: z.literal('mst-weight'), expected: z.number() }),
      z.object({
        type: z.literal('shortest-path'),
        from: z.string(),
        to: z.string(),
        expected: z.number(),
      }),
      z.object({ type: z.literal('connected'), expected: z.boolean() }),
      z.object({ type: z.literal('acyclic'), expected: z.boolean() }),
      z.object({ type: z.literal('bipartite'), expected: z.boolean() }),
    ]),
  }),
  z.object({
    kind: z.literal('boolean'),
    expression: z.string().min(1),
    variables: z.array(z.string().min(1)).min(1),
    expectedTruthTable: z.array(
      z.object({
        assignment: z.record(z.string(), z.boolean()),
        value: z.boolean(),
      }),
    ).min(1),
  }),
]))

export type QuestionVerification = z.infer<typeof verificationSchema>

/** Verification kinds that can run inside an HTTP request. */
export const IN_PROCESS_KINDS = ['math', 'sql', 'dfa', 'graph', 'boolean'] as const

// ---------------------------------------------------------------------------
// Shared normalization (mirrors fingerprint normalization)
// ---------------------------------------------------------------------------

export function normalizeVerificationText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9\u0900-\u097f ]/g, '')
    .trim()
}

// ---------------------------------------------------------------------------
// math
// ---------------------------------------------------------------------------

const MATH_IDENTIFIER_ALLOWLIST = new Set([
  'Math',
  'sqrt',
  'abs',
  'pow',
  'log',
  'ln',
  'exp',
  'sin',
  'cos',
  'tan',
  'PI',
  'E',
])

function evaluateMath(expression: string): number {
  if (expression.length > 600) throw new Error('math expression is too long')
  const prepared = expression.replace(/\^/g, '**')
  const identifiers = prepared.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []
  for (const identifier of identifiers) {
    if (!MATH_IDENTIFIER_ALLOWLIST.has(identifier)) {
      throw new Error(`math expression uses unsupported identifier: ${identifier}`)
    }
  }
  const fn = new Function(
    'Math',
    `"use strict";
     const { sqrt, abs, pow, log, exp, sin, cos, tan, PI, E } = Math;
     const ln = Math.log;
     return (${prepared});`,
  )
  const value = fn(Math)
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`math expression did not evaluate to a finite number: ${value}`)
  }
  return value
}

function verifyMath(
  verification: Extract<QuestionVerification, { kind: 'math' }>,
): void {
  const actual = evaluateMath(verification.expression)
  const tolerance = verification.tolerance ?? 1e-9
  if (Math.abs(actual - verification.expected) > tolerance) {
    throw new Error(`math mismatch: expected ${verification.expected}, got ${actual}`)
  }
}

// ---------------------------------------------------------------------------
// sql (in-memory engine; only when a SQLite runtime is importable)
// ---------------------------------------------------------------------------

type SqliteEngine = {
  exec: (statement: string) => void
  query: (statement: string) => { all: () => unknown[] }
  close: () => void
}

/** Guards against statements that could reach beyond the in-memory database. */
const SQL_FORBIDDEN_TOKENS = /\b(attach|detach|pragma|load_extension)\b/i

let sqliteProbe: 'available' | 'unavailable' | null = null

async function openInMemorySqlite(): Promise<SqliteEngine | null> {
  if (sqliteProbe === 'unavailable') return null
  try {
    // Bypass the bundler with an opaque module id; the engine exists in the
    // Bun runtime (CLI, bun test) and is absent under plain Node builds.
    const moduleId = 'bun:sqlite'
    const mod = (await import(/* webpackIgnore: true */ moduleId)) as {
      Database: new (path: string) => SqliteEngine
    }
    const database = new mod.Database(':memory:')
    sqliteProbe = 'available'
    return database
  } catch {
    sqliteProbe = 'unavailable'
    return null
  }
}

function verifySqlSync(
  engine: SqliteEngine,
  verification: Extract<QuestionVerification, { kind: 'sql' }>,
): void {
  if (SQL_FORBIDDEN_TOKENS.test(verification.schema) ||
      SQL_FORBIDDEN_TOKENS.test(verification.query)) {
    throw new Error('sql verification contains a forbidden statement')
  }
  engine.exec(verification.schema)
  const rows = engine.query(verification.query).all() as Array<
    Record<string, string | number | null>
  >
  engine.close()

  const normalizeRows = (input: Array<Record<string, string | number | null>>) =>
    input
      .map((row) =>
        Object.entries(row)
          .map(([key, value]) => `${key}=${value === null ? 'null' : String(value)}`)
          .sort()
          .join(','),
      )
      .sort()

  const expected = normalizeRows(verification.expectedRows)
  const actual = normalizeRows(rows)
  if (expected.length !== actual.length) {
    throw new Error(
      `sql row-count mismatch: expected ${expected.length}, got ${actual.length}`,
    )
  }
  for (let index = 0; index < expected.length; index += 1) {
    if (expected[index] !== actual[index]) {
      throw new Error(
        `sql row mismatch at ${index}: expected "${expected[index]}", got "${actual[index]}"`,
      )
    }
  }
}

// ---------------------------------------------------------------------------
// dfa
// ---------------------------------------------------------------------------

function verifyDfa(verification: Extract<QuestionVerification, { kind: 'dfa' }>): void {
  const { states, alphabet, start, accept, transitions, tests } = verification
  const stateSet = new Set(states)
  if (!stateSet.has(start)) throw new Error(`dfa start state ${start} is not a state`)
  for (const state of accept) {
    if (!stateSet.has(state)) throw new Error(`dfa accept state ${state} is not a state`)
  }
  for (const [state, row] of Object.entries(transitions)) {
    if (!stateSet.has(state)) throw new Error(`dfa transition table has unknown state ${state}`)
    for (const [symbol, next] of Object.entries(row)) {
      if (!alphabet.includes(symbol)) {
        throw new Error(`dfa transition uses symbol "${symbol}" outside the alphabet`)
      }
      if (!stateSet.has(next)) throw new Error(`dfa transition targets unknown state ${next}`)
    }
  }
  for (const test of tests) {
    let state = start
    for (const symbol of test.input.split('')) {
      if (!alphabet.includes(symbol)) {
        throw new Error(`dfa test input "${test.input}" uses symbol outside the alphabet`)
      }
      const next = transitions[state]?.[symbol]
      if (!next) throw new Error(`dfa has no transition from ${state} on "${symbol}"`)
      state = next
    }
    const accepted = accept.includes(state)
    if (accepted !== test.accepted) {
      throw new Error(
        `dfa test failed: input "${test.input}" accepts ${accepted}, expected ${test.accepted}`,
      )
    }
  }
}

// ---------------------------------------------------------------------------
// graph
// ---------------------------------------------------------------------------

type GraphEdge = { from: string; to: string; weight?: number }

function buildAdjacency(
  vertices: readonly string[],
  edges: readonly GraphEdge[],
  directed: boolean,
): Map<string, Array<{ to: string; weight: number }>> {
  const adjacency = new Map<string, Array<{ to: string; weight: number }>>()
  for (const vertex of vertices) adjacency.set(vertex, [])
  for (const edge of edges) {
    if (!adjacency.has(edge.from) || !adjacency.has(edge.to)) {
      throw new Error(`graph edge references an unknown vertex (${edge.from}-${edge.to})`)
    }
    const weight = edge.weight ?? 1
    adjacency.get(edge.from)!.push({ to: edge.to, weight })
    if (!directed) adjacency.get(edge.to)!.push({ to: edge.from, weight })
  }
  return adjacency
}

function mstWeight(vertices: readonly string[], edges: readonly GraphEdge[]): number {
  // Kruskal with union-find — an implementation independent of the bank's own.
  const parent = new Map<string, string>()
  for (const vertex of vertices) parent.set(vertex, vertex)
  const find = (x: string): string => {
    const root = parent.get(x)!
    if (root === x) return x
    const resolved = find(root)
    parent.set(x, resolved)
    return resolved
  }
  let total = 0
  const sorted = [...edges].sort((a, b) => (a.weight ?? 1) - (b.weight ?? 1))
  for (const edge of sorted) {
    const rootA = find(edge.from)
    const rootB = find(edge.to)
    if (rootA !== rootB) {
      parent.set(rootA, rootB)
      total += edge.weight ?? 1
    }
  }
  return total
}

function shortestPath(
  adjacency: Map<string, Array<{ to: string; weight: number }>>,
  from: string,
  to: string,
): number {
  // Dijkstra with a simple priority array.
  const distance = new Map<string, number>()
  for (const vertex of adjacency.keys()) distance.set(vertex, Number.POSITIVE_INFINITY)
  distance.set(from, 0)
  const visited = new Set<string>()
  while (true) {
    let current: string | null = null
    let best = Number.POSITIVE_INFINITY
    for (const [vertex, value] of distance) {
      if (!visited.has(vertex) && value < best) {
        best = value
        current = vertex
      }
    }
    if (current === null) break
    if (current === to) return distance.get(to)!
    visited.add(current)
    for (const edge of adjacency.get(current) ?? []) {
      const candidate = best + edge.weight
      if (candidate < (distance.get(edge.to) ?? Number.POSITIVE_INFINITY)) {
        distance.set(edge.to, candidate)
      }
    }
  }
  return distance.get(to)!
}

function isReachable(
  adjacency: Map<string, Array<{ to: string; weight: number }>>,
  from: string,
): Set<string> {
  const seen = new Set<string>([from])
  const queue = [from]
  while (queue.length > 0) {
    const vertex = queue.shift()!
    for (const edge of adjacency.get(vertex) ?? []) {
      if (!seen.has(edge.to)) {
        seen.add(edge.to)
        queue.push(edge.to)
      }
    }
  }
  return seen
}

function isAcyclic(
  vertices: readonly string[],
  edges: readonly GraphEdge[],
  directed: boolean,
): boolean {
  if (!directed) {
    // Undirected: cycle iff any edge joins two vertices already connected.
    const parent = new Map<string, string>()
    for (const vertex of vertices) parent.set(vertex, vertex)
    const find = (x: string): string => {
      const root = parent.get(x)!
      if (root === x) return x
      const resolved = find(root)
      parent.set(x, resolved)
      return resolved
    }
    for (const edge of edges) {
      const rootA = find(edge.from)
      const rootB = find(edge.to)
      if (rootA === rootB) return false
      parent.set(rootA, rootB)
    }
    return true
  }
  // Directed: iterative DFS with a colour map.
  const adjacency = buildAdjacency(vertices, edges, true)
  const colour = new Map<string, 0 | 1 | 2>()
  for (const vertex of vertices) colour.set(vertex, 0)
  for (const start of vertices) {
    if (colour.get(start) !== 0) continue
    const stack: Array<{ vertex: string; iterator: number }> = [
      { vertex: start, iterator: 0 },
    ]
    colour.set(start, 1)
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]
      const edgesFrom = adjacency.get(frame.vertex) ?? []
      if (frame.iterator < edgesFrom.length) {
        const next = edgesFrom[frame.iterator].to
        frame.iterator += 1
        if (colour.get(next) === 1) return false
        if (colour.get(next) === 0) {
          colour.set(next, 1)
          stack.push({ vertex: next, iterator: 0 })
        }
      } else {
        colour.set(frame.vertex, 2)
        stack.pop()
      }
    }
  }
  return true
}

function isBipartite(
  vertices: readonly string[],
  adjacency: Map<string, Array<{ to: string; weight: number }>>,
): boolean {
  const colour = new Map<string, 0 | 1>()
  for (const start of vertices) {
    if (colour.has(start)) continue
    colour.set(start, 0)
    const queue = [start]
    while (queue.length > 0) {
      const vertex = queue.shift()!
      for (const edge of adjacency.get(vertex) ?? []) {
        if (!colour.has(edge.to)) {
          colour.set(edge.to, colour.get(vertex) === 0 ? 1 : 0)
          queue.push(edge.to)
        } else if (colour.get(edge.to) === colour.get(vertex)) {
          return false
        }
      }
    }
  }
  return true
}

function verifyGraph(verification: Extract<QuestionVerification, { kind: 'graph' }>): void {
  const { vertices, edges, check, directed = false } = verification
  const adjacency = buildAdjacency(vertices, edges, directed)

  if (check.type === 'mst-weight') {
    if (directed) throw new Error('mst-weight check requires an undirected graph')
    const actual = mstWeight(vertices, edges)
    if (Math.abs(actual - check.expected) > 1e-9) {
      throw new Error(`graph mst-weight mismatch: expected ${check.expected}, got ${actual}`)
    }
    return
  }
  if (check.type === 'shortest-path') {
    const actual = shortestPath(adjacency, check.from, check.to)
    if (Math.abs(actual - check.expected) > 1e-9) {
      throw new Error(
        `graph shortest-path mismatch: expected ${check.expected}, got ${actual}`,
      )
    }
    return
  }
  if (check.type === 'connected') {
    const reachable = isReachable(adjacency, vertices[0])
    const actual = vertices.every((vertex) => reachable.has(vertex))
    if (actual !== check.expected) {
      throw new Error(`graph connected mismatch: expected ${check.expected}, got ${actual}`)
    }
    return
  }
  if (check.type === 'acyclic') {
    const actual = isAcyclic(vertices, edges, directed)
    if (actual !== check.expected) {
      throw new Error(`graph acyclic mismatch: expected ${check.expected}, got ${actual}`)
    }
    return
  }
  if (check.type === 'bipartite') {
    const actual = isBipartite(vertices, adjacency)
    if (actual !== check.expected) {
      throw new Error(`graph bipartite mismatch: expected ${check.expected}, got ${actual}`)
    }
  }
}

// ---------------------------------------------------------------------------
// boolean
// ---------------------------------------------------------------------------

function verifyBoolean(
  verification: Extract<QuestionVerification, { kind: 'boolean' }>,
): void {
  const { expression, variables, expectedTruthTable } = verification
  for (const identifier of variables) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
      throw new Error(`boolean variable name is not an identifier: ${identifier}`)
    }
  }
  const identifiers = expression.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []
  for (const identifier of identifiers) {
    if (!variables.includes(identifier)) {
      throw new Error(`boolean expression uses undeclared variable: ${identifier}`)
    }
  }
  if (/\b(function|return|=>|import|require)\b/.test(expression)) {
    throw new Error('boolean expression contains forbidden tokens')
  }
  const fn = new Function(...variables, `"use strict"; return (${expression});`)
  for (const row of expectedTruthTable) {
    const ordered = variables.map((variable) => {
      const value = row.assignment[variable]
      if (typeof value !== 'boolean') {
        throw new Error(`boolean truth-table row is missing variable ${variable}`)
      }
      return value
    })
    const actual = fn(...ordered)
    if (actual !== row.value) {
      throw new Error(
        `boolean mismatch for assignment ${JSON.stringify(row.assignment)}: expected ${row.value}, got ${actual}`,
      )
    }
  }
}

// ---------------------------------------------------------------------------
// Executable verification entry point
// ---------------------------------------------------------------------------

export type VerificationOutcome =
  | { status: 'pass'; detail: string }
  | { status: 'fail'; detail: string }
  | { status: 'skipped'; detail: string }

export async function runExecutableVerification(
  verification: QuestionVerification,
): Promise<VerificationOutcome> {
  try {
    const parsed = verificationSchema.parse(verification)
    if (parsed.kind === 'code') {
      return {
        status: 'skipped',
        detail: 'code verification runs in the CLI validator only; an HTTP endpoint never spawns authored processes',
      }
    }
    if (parsed.kind === 'math') {
      verifyMath(parsed)
      return { status: 'pass', detail: `math expression evaluates to ${parsed.expected}` }
    }
    if (parsed.kind === 'sql') {
      const engine = await openInMemorySqlite()
      if (!engine) {
        return {
          status: 'skipped',
          detail: 'sqlite runtime unavailable; sql verification not run here',
        }
      }
      verifySqlSync(engine, parsed)
      return { status: 'pass', detail: `sql query returned ${parsed.expectedRows.length} expected row(s)` }
    }
    if (parsed.kind === 'dfa') {
      verifyDfa(parsed)
      return { status: 'pass', detail: `dfa simulation passed ${parsed.tests.length} test(s)` }
    }
    if (parsed.kind === 'graph') {
      verifyGraph(parsed)
      return { status: 'pass', detail: `graph ${parsed.check.type} check passed` }
    }
    verifyBoolean(parsed)
    return { status: 'pass', detail: `boolean truth table matched ${parsed.expectedTruthTable.length} row(s)` }
  } catch (error) {
    return { status: 'fail', detail: (error as Error).message }
  }
}

export function tieToCorrectOption(
  verification: QuestionVerification,
  correctOptionText: string,
): { ok: true } | { ok: false; reason: string } {
  const correct = normalizeVerificationText(correctOptionText)
  if (verification.answerMatch) {
    if (!correct.includes(normalizeVerificationText(verification.answerMatch))) {
      return {
        ok: false,
        reason: `verification.answerMatch "${verification.answerMatch}" is not present in the correct option`,
      }
    }
    return { ok: true }
  }
  if (verification.kind === 'math') {
    const numbers = correctOptionText.match(/-?\d+(?:\.\d+)?/g) ?? []
    const expected = verification.expected
    const found = numbers.some(
      (number) => Math.abs(Number(number) - expected) <= (verification.tolerance ?? 1e-9),
    )
    if (!found) {
      return {
        ok: false,
        reason: `math verification expected ${expected}, but the correct option does not contain that value and no answerMatch was supplied`,
      }
    }
    return { ok: true }
  }
  if (verification.kind === 'code') {
    if (!correct.includes(normalizeVerificationText(verification.expectedOutput))) {
      return {
        ok: false,
        reason: `code verification expected "${verification.expectedOutput}", but the correct option does not contain it and no answerMatch was supplied`,
      }
    }
    return { ok: true }
  }
  return {
    ok: false,
    reason: `${verification.kind} verification requires answerMatch so the verified result is tied to the correct option`,
  }
}

// ---------------------------------------------------------------------------
// Structural validation (technical gate of the editorial workflow)
// ---------------------------------------------------------------------------

export interface StructuralQuestionInput {
  questionText: string
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  responseType: 'single' | 'multiple' | 'numeric'
  correctAnswer: string | null
  correctOptions: string[] | null
  numericAnswer: number | null
  numericTolerance: number | null
  numericToleranceMode: string | null
  numericPrecision: number | null
  explanation: string
  difficulty: string
  presentationType: string
  passage: string | null
  codeSnippet: string | null
  tableMarkdown: string | null
  sourceType: string
  source: string
  sourceUrl: string | null
  answerKeyRef: string | null
  syllabusUnit: string | null
  gateSection: string | null
  paper: string
  tags: string
  verification: QuestionVerification | null
}

export interface StructuralOptions {
  /** Allow draft questions to carry short explanations (import staging). */
  allowShortExplanation?: boolean
}

export interface StructureReport {
  passed: boolean
  issues: Array<{ field: string; message: string }>
}

const UGC_UNITS = new Set(
  Array.from({ length: 10 }, (_, index) => `P1-U${String(index + 1).padStart(2, '0')}`).concat(
    Array.from({ length: 10 }, (_, index) => `P2-U${String(index + 1).padStart(2, '0')}`),
  ),
)

const GATE_SECTIONS = new Set([
  'general-aptitude',
  'engineering-mathematics',
  'computer-science',
  'data-science-ai',
])

const PRESENTATION_TYPES = new Set([
  'text',
  'passage',
  'table',
  'diagram',
  'code',
  'mathematical',
  'data-interpretation',
])

export function validateQuestionStructure(
  question: StructuralQuestionInput,
  options: StructuralOptions = {},
): StructureReport {
  const issues: Array<{ field: string; message: string }> = []
  const fail = (field: string, message: string) => issues.push({ field, message })

  if (!question.questionText || question.questionText.trim().length < 3) {
    fail('questionText', 'the stem is required and must be meaningful')
  }
  const isNumeric = question.responseType === 'numeric'
  if (!isNumeric) {
    for (const key of ['A', 'B', 'C', 'D'] as const) {
      const option = question[`option${key}` as const]
      if (!option || !option.trim()) fail(`option${key}`, `option ${key} is empty`)
    }
    if (
      new Set(
        [question.optionA, question.optionB, question.optionC, question.optionD].map((value) =>
          normalizeVerificationText(value ?? ''),
        ),
      ).size < 4
    ) {
      fail('options', 'options must be distinct after normalisation')
    }
  } else {
    // GATE-style numeric-answer (NAT) questions present a value box, not
    // options; blank option columns are the authored representation.
    for (const key of ['A', 'B', 'C', 'D'] as const) {
      const option = question[`option${key}` as const]
      if (option && option.trim()) {
        fail(`option${key}`, 'numeric-answer questions must not carry option text')
      }
    }
  }

  if (question.responseType === 'single') {
    if (!['A', 'B', 'C', 'D'].includes(question.correctAnswer ?? '')) {
      fail('correctAnswer', 'single-response questions need exactly one correct option')
    }
  } else if (question.responseType === 'multiple') {
    const selected = question.correctOptions ?? []
    if (selected.length < 2 || selected.some((option) => !['A', 'B', 'C', 'D'].includes(option))) {
      fail('correctOptions', 'multiple-response questions need at least two valid options')
    }
  } else if (question.responseType === 'numeric') {
    if (typeof question.numericAnswer !== 'number' || !Number.isFinite(question.numericAnswer)) {
      fail('numericAnswer', 'numeric-answer questions need a finite answer key')
    }
    if (question.numericTolerance !== null && question.numericTolerance < 0) {
      fail('numericTolerance', 'numeric tolerance cannot be negative')
    }
    if (
      question.numericToleranceMode !== null &&
      !['absolute', 'relative', 'none'].includes(question.numericToleranceMode)
    ) {
      fail('numericToleranceMode', 'tolerance mode must be absolute, relative or none')
    }
    if (
      question.numericPrecision !== null &&
      (!Number.isInteger(question.numericPrecision) ||
        question.numericPrecision < 0 ||
        question.numericPrecision > 12)
    ) {
      fail('numericPrecision', 'precision must be an integer between 0 and 12')
    }
  } else {
    fail('responseType', 'response type must be single, multiple or numeric')
  }

  if (!question.explanation || question.explanation.trim().length < 80) {
    if (!options.allowShortExplanation) {
      fail('explanation', 'explanation must be at least 80 characters and teach the concept')
    }
  }
  if (!['easy', 'medium', 'hard'].includes(question.difficulty)) {
    fail('difficulty', 'difficulty must be easy, medium or hard')
  }
  if (!PRESENTATION_TYPES.has(question.presentationType)) {
    fail('presentationType', 'presentation type is not a known kind')
  }
  if (question.presentationType === 'passage' && !question.passage?.trim()) {
    fail('passage', 'passage presentation requires passage text')
  }
  if (
    (question.presentationType === 'table' ||
      question.presentationType === 'data-interpretation') &&
    !question.tableMarkdown?.trim()
  ) {
    fail('tableMarkdown', `${question.presentationType} presentation requires tableMarkdown`)
  }
  if (question.presentationType === 'code' && !question.codeSnippet?.trim()) {
    fail('codeSnippet', 'code presentation requires codeSnippet')
  }
  if (
    question.presentationType === 'mathematical' &&
    !question.questionText.includes('$') &&
    !question.tableMarkdown
  ) {
    fail('questionText', 'mathematical presentation requires math notation')
  }

  if (!question.sourceType || !['official_pyq', 'verified_pyq', 'practice', 'mock'].includes(question.sourceType)) {
    fail('sourceType', 'source type must be a known classification')
  }
  if (!question.source?.trim()) fail('source', 'a human-readable source is required')
  if ((question.sourceType === 'official_pyq' || question.sourceType === 'verified_pyq') &&
      !question.answerKeyRef?.trim()) {
    fail('answerKeyRef', 'previous-year questions must reference an official answer key')
  }

  if (question.paper === 'I' || question.paper === 'II') {
    // A GATE-authored row maps its syllabus through the official GATE section
    // tag instead of a UGC unit code; the editorial bank family is recorded
    // by the importer, so no UGC syllabusUnit is expected on those rows.
    const gateAuthored =
      question.gateSection !== null && GATE_SECTIONS.has(question.gateSection)
    if (!gateAuthored && (!question.syllabusUnit || !UGC_UNITS.has(question.syllabusUnit))) {
      fail('syllabusUnit', 'UGC questions must map to an official syllabus unit code')
    }
  } else if (question.gateSection !== null && !GATE_SECTIONS.has(question.gateSection)) {
    fail('gateSection', 'gate section must be a known section code')
  }

  const lowerText = `${question.questionText}\n${question.explanation}`.toLowerCase()
  for (const phrase of ['previous year', 'pyq', 'asked in ugc net', 'official question']) {
    if (lowerText.includes(phrase) && question.sourceType === 'practice') {
      fail('questionText', `original practice content must not claim to be a previous-year question (${phrase})`)
    }
  }

  if (question.verification) {
    const parsed = verificationSchema.safeParse(question.verification)
    if (!parsed.success) {
      fail('verification', `verification metadata is malformed: ${parsed.error.issues[0]?.message}`)
    }
  }

  return { passed: issues.length === 0, issues }
}

/** Options used by the editorial workflow gates (import staging is stricter). */
export const STRUCTURAL_OPTIONS: StructuralOptions = {}

/** Parse the stored verificationData JSON column, tolerating bad input. */
export function extractVerificationInput(
  verificationData: string | null,
): QuestionVerification | null {
  if (!verificationData) return null
  try {
    const parsed = verificationSchema.safeParse(JSON.parse(verificationData))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
