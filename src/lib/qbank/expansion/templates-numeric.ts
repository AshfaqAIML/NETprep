/**
 * Seeded parameter spaces, stem renderers and distractor models for the ten
 * numeric templates (Prompt 13 — "numerical and mathematical exercises").
 *
 * Instantiations are fully deterministic from the seed. The stem renderer of
 * each template emits ONE canonical sentence pattern per difficulty tier so
 * that the independent solver (solver.ts) can re-extract the parameters from
 * the rendered text and re-derive the answer with its own implementation —
 * the generator never validates its own output.
 *
 * Distractors are computed from documented error models (additive-instead-of-
 * compound, sign slip, dropped step, order swap, decimal slip) so every wrong
 * option is a plausible, teachable mistake rather than noise.
 */

import type { CandidateDifficulty, ExpansionResponseType, ExpansionStrategy, TemplateTopic } from './templates'
import { roundTo2 } from './numeric-utils'
import type { SeededRandom } from './rng'

export interface NumericInstantiation {
  /** Numbers embedded in the stem, in the order the text shows them. */
  values: number[]
  /** Decimals used to render each stem value. */
  stemDecimals: number[]
  /** The answer computed by the generation formula (rounded). */
  answer: number
  /** Decimals used to render the answer in options and explanation. */
  answerDecimals: number
  /** Unit label appended to the rendered answer ("days", "km/h", ...). */
  answerUnit: string
  /** Money amounts render with the "Rs. " prefix when true. */
  rupees: boolean
  /** Math-evidence expression re-computing the answer (harness-safe). */
  evidenceExpression: string
  /** Human explanation lines composed from the same computation. */
  steps: string[]
  /** Render hints (direction words, nouns); never used by the solver. */
  meta: Record<string, string | number | undefined>
}

export interface NumericTemplateSpec {
  id: string
  title: string
  description: string
  responseTypes: readonly ExpansionResponseType[]
  anchorTags: readonly string[]
  topics: readonly TemplateTopic[]
  minCount: number
  maxCount: number
  /** NAT tolerance applied when the batch requests numeric-response items. */
  natTolerance: number
  /** NAT tolerance mode for stored evidence. */
  natToleranceMode: 'absolute' | 'relative' | 'none'
  /** NAT decimal precision (digits after the point candidates may enter). */
  natPrecision: number
  generate(rng: SeededRandom, difficulty: CandidateDifficulty): NumericInstantiation
  renderStem(inst: NumericInstantiation): string
  /** Wrong answers derived from documented error models. */
  distractors(inst: NumericInstantiation): number[]
}

const fmt = (value: number, decimals: number, unit: string, rupees: boolean): string =>
  `${rupees ? 'Rs. ' : ''}${value.toFixed(decimals)}${unit ? ` ${unit}` : ''}`

/** Render an answer value exactly the way options and explanations show it. */
export function renderAnswer(inst: NumericInstantiation, value: number): string {
  return fmt(value, inst.answerDecimals, inst.answerUnit, inst.rupees)
}

// ---------------------------------------------------------------------------
// 1. Compound percentage change
// ---------------------------------------------------------------------------

const percentageChange: NumericTemplateSpec = {
  id: 'num-percentage-change',
  title: 'Compound percentage change',
  description:
    'Successive percentage changes on a base amount: one step (easy), a two-step chain (medium), a mark-up, discount and recovery chain (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['percentage', 'percentage-change'],
  minCount: 1,
  maxCount: 40,
  natTolerance: 0.05,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Percentage',
      subtopic: 'percentage', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Percentages',
      subtopic: 'percentage', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Percentages',
      subtopic: 'percentage', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    if (difficulty === 'easy') {
      const base = rng.pick([400, 600, 800, 1200, 1500, 2000, 2400, 3000])
      const pct = rng.int(4, 25)
      const increased = rng.next() < 0.5
      const sign = increased ? 1 : -1
      const answer = roundTo2(base * (1 + (sign * pct) / 100))
      return {
        values: [base, pct], stemDecimals: [0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `${base}*(1+${sign * pct}/100)`,
        steps: [
          `Start from the base amount of Rs. ${base.toFixed(2)}.`,
          `A ${pct}% ${increased ? 'increase' : 'decrease'} multiplies the amount by (1 ${increased ? '+' : '-'} ${pct}/100), giving Rs. ${base.toFixed(2)} ${increased ? 'plus' : 'minus'} Rs. ${(base * pct / 100).toFixed(2)}.`,
          `The final amount is therefore Rs. ${answer.toFixed(2)}.`,
        ],
        meta: { increased: increased ? 1 : 0 },
      }
    }
    if (difficulty === 'medium') {
      const base = rng.pick([500, 800, 1000, 1250, 1600, 2000, 2500])
      const p1 = rng.int(5, 20)
      const p2 = rng.int(3, 15)
      const answer = roundTo2(base * (1 + p1 / 100) * (1 - p2 / 100))
      return {
        values: [base, p1, p2], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `${base}*(1+${p1}/100)*(1-${p2}/100)`,
        steps: [
          `First change: Rs. ${base.toFixed(2)} increased by ${p1}% gives Rs. ${roundTo2(base * (1 + p1 / 100)).toFixed(2)}.`,
          `Second change: decreasing that by ${p2}% gives Rs. ${answer.toFixed(2)}.`,
          'Successive percentage changes compound multiplicatively; the percentages never simply add or subtract.',
        ],
        meta: {},
      }
    }
    const base = rng.pick([1000, 1500, 2000, 3000, 4000])
    const up = rng.int(10, 30)
    const down = rng.int(5, 20)
    const recover = rng.int(2, 8)
    const answer = roundTo2(base * (1 + up / 100) * (1 - down / 100) * (1 + recover / 100))
    return {
      values: [base, up, down, recover], stemDecimals: [0, 0, 0, 0],
      answer, answerDecimals: 2, answerUnit: '', rupees: true,
      evidenceExpression: `${base}*(1+${up}/100)*(1-${down}/100)*(1+${recover}/100)`,
      steps: [
        `Mark-up: Rs. ${base.toFixed(2)} raised by ${up}% gives Rs. ${roundTo2(base * (1 + up / 100)).toFixed(2)}.`,
        `Discount: a ${down}% cut on the marked price gives Rs. ${roundTo2(base * (1 + up / 100) * (1 - down / 100)).toFixed(2)}.`,
        `Handling charge: adding ${recover}% of the discounted price gives the final Rs. ${answer.toFixed(2)}.`,
      ],
      meta: {},
    }
  },
  renderStem(inst) {
    const [base, a] = inst.values
    if (inst.values.length === 2) {
      const increased = inst.meta.increased === 1
      return `The marked price of a laboratory manual is Rs. ${base.toFixed(0)}. In a clearance offer its price is ${increased ? 'increased' : 'decreased'} by ${a}%. What is the new price of the manual (in Rs., correct to two decimal places)?`
    }
    if (inst.values.length === 3) {
      return `The annual membership fee of a study circle is Rs. ${base.toFixed(0)}. This year the fee is increased by ${a}%, and next year the new fee is decreased by ${inst.values[2] ?? 0}%. What is the fee after the second change (in Rs., correct to two decimal places)?`
    }
    const [ , up, down, recover] = inst.values
    return `An equipment catalogue lists a device at Rs. ${base.toFixed(0)}. The seller marks the price up by ${up}%, then offers a discount of ${down}% on the marked price, and finally adds a handling charge of ${recover}% of the discounted price. How much does the buyer pay (in Rs., correct to two decimal places)?`
  },
  distractors(inst) {
    const [base, a] = inst.values
    if (inst.values.length === 2) {
      const increased = inst.meta.increased === 1
      const pct = a
      return [
        roundTo2(base * (1 + (increased ? -pct : pct) / 100)), // direction slip
        roundTo2(base + (increased ? base * pct : -base * pct) / 1000), // decimal slip
        roundTo2(base * (1 + (increased ? pct : -pct) / 50)), // halved denominator
      ]
    }
    if (inst.values.length === 3) {
      const p1 = a
      const p2 = inst.values[2] ?? 0
      return [
        roundTo2(base * (1 + (p1 - p2) / 100)), // additive model
        roundTo2(base * (1 + p1 / 100) * (1 + p2 / 100)), // sign slip on second change
        roundTo2(base * (1 + p1 / 100)), // second change dropped
      ]
    }
    const up = a
    const down = inst.values[2] ?? 0
    const recover = inst.values[3] ?? 0
    return [
      roundTo2(base * (1 + (up - down + recover) / 100)), // additive model
      roundTo2(base * (1 + up / 100) * (1 - down / 100)), // recovery dropped
      roundTo2(base * (1 - down / 100) * (1 + up / 100) * (1 + recover / 100)), // order swap
    ]
  },
}

// ---------------------------------------------------------------------------
// 2. Composite average
// ---------------------------------------------------------------------------

const averageComposite: NumericTemplateSpec = {
  id: 'num-average-composite',
  title: 'Composite average of groups',
  description:
    'Combined average of two groups (easy), three groups (medium), and average-after-removal reasoning (hard). All answers are exact.',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['average', 'averages', 'mean'],
  minCount: 1,
  maxCount: 40,
  natTolerance: 0.01,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Averages',
      subtopic: 'average', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Averages',
      subtopic: 'average', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Averages',
      subtopic: 'average', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    if (difficulty === 'easy') {
      const n1 = rng.int(10, 30)
      const n2 = rng.int(10, 30)
      const a1 = rng.int(50, 80)
      const a2 = rng.int(50, 80)
      const answer = roundTo2((n1 * a1 + n2 * a2) / (n1 + n2))
      return {
        values: [n1, a1, n2, a2], stemDecimals: [0, 0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: false,
        evidenceExpression: `(${n1 * a1}+${n2 * a2})/${n1 + n2}`,
        steps: [
          `Section A contributes ${n1} x ${a1} = ${n1 * a1} marks in total.`,
          `Section B contributes ${n2} x ${a2} = ${n2 * a2} marks in total.`,
          `The combined average is (${n1 * a1} + ${n2 * a2}) / (${n1} + ${n2}) = ${answer.toFixed(2)} marks.`,
        ],
        meta: {},
      }
    }
    if (difficulty === 'medium') {
      const n1 = rng.int(8, 20)
      const n2 = rng.int(8, 20)
      const n3 = rng.int(8, 20)
      const a1 = rng.int(40, 70)
      const a2 = rng.int(40, 70)
      const a3 = rng.int(40, 70)
      const answer = roundTo2((n1 * a1 + n2 * a2 + n3 * a3) / (n1 + n2 + n3))
      return {
        values: [n1, a1, n2, a2, n3, a3], stemDecimals: [0, 0, 0, 0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: false,
        evidenceExpression: `(${n1 * a1}+${n2 * a2}+${n3 * a3})/${n1 + n2 + n3}`,
        steps: [
          `Batch one totals ${n1} x ${a1} = ${n1 * a1}; batch two totals ${n2} x ${a2} = ${n2 * a2}; batch three totals ${n3} x ${a3} = ${n3 * a3}.`,
          `All three batches together hold ${n1 + n2 + n3} students.`,
          `The combined average is (${n1 * a1} + ${n2 * a2} + ${n3 * a3}) / (${n1 + n2 + n3}) = ${answer.toFixed(2)}.`,
        ],
        meta: {},
      }
    }
    // hard: average of n numbers is A; after removing one number the average
    // of the remaining n-1 numbers is B; find the removed number.
    const n = rng.int(8, 15)
    const A = rng.int(30, 90)
    const B = rng.int(20, A - 5)
    const answer = roundTo2(n * A - (n - 1) * B)
    return {
      values: [n, A, B], stemDecimals: [0, 0, 0],
      answer, answerDecimals: 2, answerUnit: '', rupees: false,
      evidenceExpression: `${n}*${A}-${n - 1}*${B}`,
      steps: [
        `The total of all ${n} readings is ${n} x ${A} = ${n * A}.`,
        `After one reading is removed, ${n - 1} readings remain with average ${B}, so their total is ${(n - 1) * B}.`,
        `The removed reading is ${n * A} - ${(n - 1) * B} = ${answer.toFixed(2)}.`,
      ],
      meta: {},
    }
  },
  renderStem(inst) {
    const [n1, a1, n2, a2] = inst.values
    if (inst.values.length === 4) {
      return `In a mock test, ${n1} candidates of section A average ${a1} marks and ${n2} candidates of section B average ${a2} marks. What is the average mark of the two sections combined (correct to two decimal places)?`
    }
    if (inst.values.length === 6) {
      const [b1, s1, b2, s2, b3, s3] = inst.values
      return `A training programme has ${b1} scholars with average score ${s1}, ${b2} scholars with average score ${s2}, and ${b3} scholars with average score ${s3}. What is the average score of all scholars together (correct to two decimal places)?`
    }
    const [n, A, B] = inst.values
    return `The average of ${n} temperature readings is ${A} degrees. When one reading is removed, the average of the remaining ${n - 1} readings becomes ${B} degrees. What was the value of the removed reading?`
  },
  distractors(inst) {
    const v = inst.values
    if (v.length === 4) {
      const [n1, a1, n2, a2] = v
      return [
        roundTo2((a1 + a2) / 2), // averages of averages
        roundTo2((n1 * a1 + n2 * a2) / Math.abs(n1 - n2) || 1), // wrong denominator
        roundTo2((n1 * a1 + n2 * a2) / (n1 + n2 + 1)), // off-by-one count
      ]
    }
    if (v.length === 6) {
      const [n1, a1, n2, a2, n3, a3] = v
      return [
        roundTo2((a1 + a2 + a3) / 3), // averages of averages
        roundTo2((n1 * a1 + n2 * a2 + n3 * a3) / (n1 + n2)), // third batch dropped from denominator
        roundTo2((n1 * a1 + n2 * a2 + n3 * a3) / (n1 + n2 + n3 + 1)), // off-by-one count
      ]
    }
    const [n, A, B] = v
    return [
      roundTo2(A - B), // simple difference
      roundTo2(n * A - n * B), // wrong remaining count
      roundTo2((n - 1) * B - n * A), // sign slip
    ]
  },
}

// ---------------------------------------------------------------------------
// 3. Ratio division
// ---------------------------------------------------------------------------

const ratioDivision: NumericTemplateSpec = {
  id: 'num-ratio-division',
  title: 'Division in a given ratio',
  description:
    'Divide an amount in a ratio (easy), with a donation removed first (medium), and a three-way ratio with a difference asked (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['ratio', 'ratio-and-proportion'],
  minCount: 1,
  maxCount: 40,
  natTolerance: 0.01,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Ratio and Proportion',
      subtopic: 'ratio', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Ratio and Proportion',
      subtopic: 'ratio', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Ratio and Proportion',
      subtopic: 'ratio', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    if (difficulty === 'easy') {
      const a = rng.int(2, 7)
      const b = rng.int(2, 7)
      const total = (a + b) * rng.int(4, 15)
      const answer = roundTo2((total / (a + b)) * a)
      return {
        values: [total, a, b], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `${total}/${a + b}*${a}`,
        steps: [
          `One ratio part equals Rs. ${total} / (${a} + ${b}) = Rs. ${roundTo2(total / (a + b)).toFixed(2)}.`,
          `The first share takes ${a} parts: ${a} x Rs. ${roundTo2(total / (a + b)).toFixed(2)} = Rs. ${answer.toFixed(2)}.`,
          `The second share is the remaining Rs. ${roundTo2(total - answer).toFixed(2)}.`,
        ],
        meta: {},
      }
    }
    if (difficulty === 'medium') {
      const a = rng.int(2, 6)
      const b = rng.int(2, 6)
      const c = rng.int(2, 6)
      const donation = rng.pick([500, 800, 1000, 1200])
      const total = donation + (a + b + c) * rng.int(5, 12)
      const rest = total - donation
      const answer = roundTo2((rest / (a + b + c)) * a)
      return {
        values: [total, donation, a, b, c], stemDecimals: [0, 0, 0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `(${total}-${donation})/(${a}+${b}+${c})*${a}`,
        steps: [
          `Remove the donation first: Rs. ${total} - Rs. ${donation} = Rs. ${rest} is shared.`,
          `One part of the ratio ${a}:${b}:${c} is Rs. ${rest} / (${a} + ${b} + ${c}) = Rs. ${roundTo2(rest / (a + b + c)).toFixed(2)}.`,
          `The first recipient gets ${a} parts: Rs. ${answer.toFixed(2)}.`,
        ],
        meta: {},
      }
    }
    const a = rng.int(3, 8)
    const b = rng.int(2, 7)
    const c = rng.int(1, 5)
    const part = rng.pick([200, 300, 400, 500])
    const total = part * (a + b + c)
    const answer = roundTo2((a - b) * part)
    return {
      values: [total, a, b, c], stemDecimals: [0, 0, 0, 0],
      answer, answerDecimals: 2, answerUnit: '', rupees: true,
      evidenceExpression: `(${a}-${b})*${total}/(${a}+${b}+${c})`,
      steps: [
        `The whole amount Rs. ${total} splits into ${a} + ${b} + ${c} = ${a + b + c} parts, so one part is Rs. ${part}.`,
        `The first group receives Rs. ${a * part}; the second receives Rs. ${b * part}.`,
        `The difference asked for is Rs. ${a * part} - Rs. ${b * part} = Rs. ${answer.toFixed(2)}.`,
      ],
      meta: {},
    }
  },
  renderStem(inst) {
    const v = inst.values
    if (v.length === 3) {
      const [total, a, b] = v
      return `A grant of Rs. ${total} is to be divided between two research labs in the ratio ${a} : ${b}. How much does the first lab receive (in Rs.)?`
    }
    if (v.length === 5) {
      const [total, donation, a, b, c] = v
      return `An institution receives Rs. ${total}, out of which Rs. ${donation} is donated to a library. The remaining amount is divided among three departments in the ratio ${a} : ${b} : ${c}. How much does the first department receive (in Rs.)?`
    }
    const [total, a, b, c] = v
    return `A prize fund of Rs. ${total} is divided among three students in the ratio ${a} : ${b} : ${c}. How much more does the first student receive than the second (in Rs.)?`
  },
  distractors(inst) {
    const v = inst.values
    if (v.length === 3) {
      const [total, a, b] = v
      return [
        roundTo2((total / (a + b)) * b), // other share
        roundTo2(total / a), // part-to-part slip
        roundTo2(total * (a / 100)), // percent slip
      ]
    }
    if (v.length === 5) {
      const [total, donation, a, b, c] = v
      const rest = total - donation
      return [
        roundTo2((total / (a + b + c)) * a), // donation not removed
        roundTo2((rest / (a + b + c)) * b), // second share
        roundTo2(rest / (a + b + c)), // one part only
      ]
    }
    const [total, a, b, c] = v
    const part = total / (a + b + c)
    return [
      roundTo2((a + b) * part), // sum instead of difference
      roundTo2((a - c) * part), // wrong pair
      roundTo2(a * part), // first share itself
    ]
  },
}

// ---------------------------------------------------------------------------
// 4. Simple and compound interest
// ---------------------------------------------------------------------------

const interest: NumericTemplateSpec = {
  id: 'num-interest',
  title: 'Simple and compound interest',
  description:
    'Simple interest amount (easy), compound interest amount (medium), and the difference between the two (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['interest', 'simple-interest', 'compound-interest'],
  minCount: 1,
  maxCount: 40,
  natTolerance: 0.05,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Interest',
      subtopic: 'interest', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Interest',
      subtopic: 'interest', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Interest',
      subtopic: 'interest', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    const principal = rng.pick([4000, 5000, 6000, 8000, 10000, 12000, 15000])
    const rate = rng.pick([4, 5, 6, 8, 10, 12])
    const years = rng.int(2, 3)
    const si = roundTo2(principal * rate * years / 100)
    const ciAmount = roundTo2(principal * (1 + rate / 100) ** years)
    if (difficulty === 'easy') {      const answer = si
      return {
        values: [principal, rate, years], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `${principal}*${rate}*${years}/100`,
        steps: [
          `Simple interest uses I = P x R x T / 100 on the original principal only.`,
          `Here I = ${principal} x ${rate} x ${years} / 100 = Rs. ${answer.toFixed(2)}.`,
          'No interest is added to the principal during the period in simple interest.',
        ],
        meta: { kind: 'simple' },
      }
    }
    if (difficulty === 'medium') {
      const ciInterest = roundTo2(ciAmount - principal)
      const answer = ciInterest
      return {
        values: [principal, rate, years], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `${principal}*pow(1+${rate}/100,${years})-${principal}`,
        steps: [
          `Compound interest grows the amount as P x (1 + r/100)^t.`,
          `Amount = ${principal} x (1 + ${rate}/100)^${years} = Rs. ${ciAmount.toFixed(2)}.`,
          `The interest earned is the amount minus the principal: Rs. ${answer.toFixed(2)}.`,
        ],
        meta: { kind: 'compound' },
      }
    }
    const answer = roundTo2(ciAmount - (principal + si))
    return {
      values: [principal, rate, years], stemDecimals: [0, 0, 0],
      answer, answerDecimals: 2, answerUnit: '', rupees: true,
      evidenceExpression: `${principal}*pow(1+${rate}/100,${years})-${principal}-${principal}*${rate}*${years}/100`,
      steps: [
        `Compound-interest amount: ${principal} x (1 + ${rate}/100)^${years} = Rs. ${ciAmount.toFixed(2)}, so its interest is Rs. ${roundTo2(ciAmount - principal).toFixed(2)}.`,
        `Simple interest for the same period: ${principal} x ${rate} x ${years} / 100 = Rs. ${si.toFixed(2)}.`,
        `The difference is Rs. ${roundTo2(ciAmount - principal).toFixed(2)} - Rs. ${si.toFixed(2)} = Rs. ${answer.toFixed(2)}.`,
      ],
      meta: { kind: 'difference' },
    }
  },
  renderStem(inst) {
    const [principal, rate, years] = inst.values
    if (inst.meta.kind === 'simple') {
      return `A sum of Rs. ${principal} is lent at ${rate}% simple interest per annum for ${years} years. What is the interest earned (in Rs.)?`
    }
    if (inst.meta.kind === 'difference') {
      return `A sum of Rs. ${principal} is invested for ${years} years at ${rate}% per annum. Anuradha computes the interest with the compound-interest convention, while Bharat computes it with the simple-interest formula. By how much does Anuradha's interest exceed Bharat's (in Rs.)?`
    }
    return `A sum of Rs. ${principal} is deposited at ${rate}% per annum, compounded annually, for ${years} years. How much compound interest does the deposit earn (in Rs.)?`
  },
  distractors(inst) {
    const [principal, rate, years] = inst.values
    const si = roundTo2((principal as number) * (rate as number) * (years as number) / 100)
    const ciInterest = roundTo2((principal as number) * (1 + (rate as number) / 100) ** (years as number) - (principal as number))
    const shortYear = roundTo2((principal as number) * (1 + (rate as number) / 100) ** ((years as number) - 1) - (principal as number))
    return [
      si, // compound question answered with simple interest
      shortYear, // one compounding year dropped
      roundTo2((principal as number) * (rate as number) * (years as number)), // percent slip (missing /100)
    ].map((value) => (value === ciInterest ? roundTo2(value + (principal as number) * 0.03 + 1) : value))
  },
}

// ---------------------------------------------------------------------------
// 5. Average speed over a multi-leg journey
// ---------------------------------------------------------------------------

const speedTime: NumericTemplateSpec = {
  id: 'num-speed-time',
  title: 'Average speed over a journey',
  description:
    'Two-leg journey with equal distances (easy), two-leg with different distances (medium), three-leg journey (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['speed', 'time-and-distance', 'average-speed'],
  minCount: 1,
  maxCount: 40,
  natTolerance: 0.05,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Time and Distance',
      subtopic: 'time-and-distance', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Time and Distance',
      subtopic: 'time-and-distance', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Time and Distance',
      subtopic: 'time-and-distance', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    if (difficulty === 'easy') {
      const speed1 = rng.pick([30, 40, 45, 50, 60])
      const speed2 = rng.pick([30, 40, 45, 50, 60])
      const distance = rng.pick([60, 90, 120, 180])
      const answer = roundTo2(2 * speed1 * speed2 / (speed1 + speed2))
      return {
        values: [distance, speed1, speed2], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 2, answerUnit: 'km/h', rupees: false,
        evidenceExpression: `2*${speed1}*${speed2}/(${speed1}+${speed2})`,
        steps: [
          `Each leg covers ${distance} km, so the whole journey is ${2 * distance} km.`,
          `Time for leg one: ${distance}/${speed1} h; time for leg two: ${distance}/${speed2} h; total time = ${roundTo2(distance / speed1 + distance / speed2).toFixed(2)} h.`,
          `Average speed = total distance / total time = ${answer.toFixed(2)} km/h. For equal legs it also equals the harmonic mean 2v1v2/(v1+v2).`,
        ],
        meta: { legs: 2, equal: 1 },
      }
    }
    if (difficulty === 'medium') {
      const d1 = rng.pick([60, 90, 120, 150])
      const d2 = rng.pick([40, 60, 80, 100])
      const s1 = rng.pick([40, 50, 60, 75])
      const s2 = rng.pick([30, 45, 50, 60])
      const totalTime = d1 / s1 + d2 / s2
      const answer = roundTo2((d1 + d2) / totalTime)
      return {
        values: [d1, s1, d2, s2], stemDecimals: [0, 0, 0, 0],
        answer, answerDecimals: 2, answerUnit: 'km/h', rupees: false,
        evidenceExpression: `(${d1}+${d2})/(${d1}/${s1}+${d2}/${s2})`,
        steps: [
          `Time for the first ${d1} km at ${s1} km/h is ${roundTo2(d1 / s1).toFixed(2)} h.`,
          `Time for the next ${d2} km at ${s2} km/h is ${roundTo2(d2 / s2).toFixed(2)} h.`,
          `Average speed = (${d1} + ${d2}) / (${roundTo2(d1 / s1).toFixed(2)} + ${roundTo2(d2 / s2).toFixed(2)}) = ${answer.toFixed(2)} km/h.`,
        ],
        meta: { legs: 2, equal: 0 },
      }
    }
    const d1 = rng.pick([30, 45, 60])
    const d2 = rng.pick([30, 40, 50])
    const d3 = rng.pick([20, 30, 45])
    const s1 = rng.pick([30, 40, 60])
    const s2 = rng.pick([20, 30, 40])
    const s3 = rng.pick([15, 20, 25])
    const totalTime = d1 / s1 + d2 / s2 + d3 / s3
    const answer = roundTo2((d1 + d2 + d3) / totalTime)
    return {
      values: [d1, s1, d2, s2, d3, s3], stemDecimals: [0, 0, 0, 0, 0, 0],
      answer, answerDecimals: 2, answerUnit: 'km/h', rupees: false,
      evidenceExpression: `(${d1}+${d2}+${d3})/(${d1}/${s1}+${d2}/${s2}+${d3}/${s3})`,
      steps: [
        `The three legs take ${roundTo2(d1 / s1).toFixed(2)} h, ${roundTo2(d2 / s2).toFixed(2)} h and ${roundTo2(d3 / s3).toFixed(2)} h respectively.`,
        `Total distance = ${d1 + d2 + d3} km; total time = ${roundTo2(totalTime).toFixed(2)} h.`,
        `Average speed = ${d1 + d2 + d3} / ${roundTo2(totalTime).toFixed(2)} = ${answer.toFixed(2)} km/h.`,
      ],
      meta: { legs: 3, equal: 0 },
    }
  },
  renderStem(inst) {
    const v = inst.values
    if (v.length === 3) {
      const [distance, s1, s2] = v
      return `A courier travels the first ${distance} km of a route at ${s1} km/h and the next ${distance} km at ${s2} km/h. What is the average speed for the whole journey (in km/h, correct to two decimal places)?`
    }
    if (v.length === 4) {
      const [d1, s1, d2, s2] = v
      return `A research assistant cycles ${d1} km to campus at ${s1} km/h and then rides ${d2} km further to a field site at ${s2} km/h. What is the average speed for the entire trip (in km/h, correct to two decimal places)?`
    }
    const [d1, s1, d2, s2, d3, s3] = v
    return `A delivery van covers ${d1} km at ${s1} km/h, then ${d2} km at ${s2} km/h, and finally ${d3} km at ${s3} km/h. What is its average speed for the whole journey (in km/h, correct to two decimal places)?`
  },
  distractors(inst) {
    const v = inst.values
    if (v.length === 3) {
      const [distance, s1, s2] = v
      return [
        roundTo2((s1 + s2) / 2), // arithmetic mean of speeds
        roundTo2((distance + distance) / (distance / s1 + distance / s2 + 0.5)), // time inflated
        roundTo2(2 * s1 * s2 / (s1 + s2) / 2), // half the harmonic mean
      ]
    }
    if (v.length === 4) {
      const [d1, s1, d2, s2] = v
      return [
        roundTo2((s1 + s2) / 2), // arithmetic mean
        roundTo2(((d1 as number) + (d2 as number)) / ((d1 as number) / (s1 as number) + (d2 as number) / (s2 as number)) * 0.9), // 10% understated speed
        roundTo2((d1 as number) / (s1 as number) + (d2 as number) / (s2 as number)), // total time reported as speed
      ]
    }
    const [d1, s1, d2, s2, d3, s3] = v
    return [
      roundTo2((s1 + s2 + s3) / 3), // arithmetic mean
      roundTo2(d1 / s1 + d2 / s2 + d3 / s3), // total time
      roundTo2((d1 + d2 + d3) / (d1 / s1 + d2 / s2)), // third leg dropped
    ]
  },
}

// ---------------------------------------------------------------------------
// 6. Work and time (pipes and people)
// ---------------------------------------------------------------------------

const workRate: NumericTemplateSpec = {
  id: 'num-work-rate',
  title: 'Work rates working together',
  description:
    'Two workers together (easy), a slow worker joining mid-way (medium), three workers with unequal rates (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['work-and-time', 'work-rate'],
  minCount: 1,
  maxCount: 40,
  natTolerance: 0.05,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Work and Time',
      subtopic: 'work-and-time', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Work and Time',
      subtopic: 'work-and-time', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Work and Time',
      subtopic: 'work-and-time', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    if (difficulty === 'easy') {
      const a = rng.pick([6, 8, 10, 12, 15, 20])
      const b = rng.pick([4, 5, 10, 12, 30])
      const answer = roundTo2((a * b) / (a + b))
      return {
        values: [a, b], stemDecimals: [0, 0],
        answer, answerDecimals: 2, answerUnit: 'days', rupees: false,
        evidenceExpression: `${a}*${b}/(${a}+${b})`,
        steps: [
          `Archana alone finishes the job in ${a} days, so her rate is 1/${a} of the job per day.`,
          `Bhavna alone finishes it in ${b} days, so her rate is 1/${b} of the job per day.`,
          `Working together their combined rate is 1/${a} + 1/${b} = ${roundTo2((a + b) / (a * b)).toFixed(4)} of the job per day, so they need ${answer.toFixed(2)} days.`,
        ],
        meta: { kind: 'two-together' },
      }
    }
    if (difficulty === 'medium') {
      const a = rng.pick([10, 12, 15, 20])
      const b = rng.pick([15, 20, 30])
      const tMax = Math.max(1, Math.min(4, Math.floor(a / 2) - 1))
      const t = rng.int(1, tMax)
      const remaining = 1 - t * (1 / a)
      const answer = roundTo2(t + remaining / (1 / a + 1 / b))
      return {
        values: [a, b, t], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 2, answerUnit: 'days', rupees: false,
        evidenceExpression: `${t}+(1-${t}/${a})/(1/${a}+1/${b})`,
        steps: [
          `In the first ${t} days A alone completes ${t}/${a} = ${roundTo2(t / a).toFixed(2)} of the job, leaving ${roundTo2(1 - t / a).toFixed(2)} of it.`,
          `Together A and B work at 1/${a} + 1/${b} = ${roundTo2(1 / a + 1 / b).toFixed(4)} of the job per day.`,
          `The remainder needs ${roundTo2((1 - t / a) / (1 / a + 1 / b)).toFixed(2)} more days, so the job finishes in ${answer.toFixed(2)} days in total.`,
        ],
        meta: { kind: 'join-midway' },
      }
    }
    const a = rng.pick([12, 15, 20])
    const b = rng.pick([10, 12, 15])
    const c = rng.pick([20, 30, 60])
    const answer = roundTo2(1 / (1 / a + 1 / b + 1 / c))
    return {
      values: [a, b, c], stemDecimals: [0, 0, 0],
      answer, answerDecimals: 2, answerUnit: 'days', rupees: false,
      evidenceExpression: `1/(1/${a}+1/${b}+1/${c})`,
      steps: [
        `The daily rates are 1/${a}, 1/${b} and 1/${c} of the job.`,
        `Their sum is ${roundTo2(1 / a + 1 / b + 1 / c).toFixed(4)} of the job per day.`,
        `The whole job therefore takes 1 / ${roundTo2(1 / a + 1 / b + 1 / c).toFixed(4)} = ${answer.toFixed(2)} days.`,
      ],
      meta: { kind: 'three-together' },
    }
  },
  renderStem(inst) {
    const v = inst.values
    const kind = String(inst.meta.kind)
    if (kind === 'two-together') {
      const [a, b] = v
      return `Archana can digitise a set of manuscripts in ${a} days working alone, and Bhavna can digitise the same set in ${b} days working alone. Working together, how many days will the two take (correct to two decimal places)?`
    }
    if (kind === 'join-midway') {
      const [a, b, t] = v
      return `Copier A can complete a print job in ${a} days. After A works alone for ${t} days, copier B, which needs ${b} days for the full job, joins in. From the start, how many days does the whole job take (correct to two decimal places)?`
    }
    const [a, b, c] = v
    return `Three archivists can catalogue a collection in ${a}, ${b} and ${c} days respectively when working alone. Working together, how many days will they take (correct to two decimal places)?`
  },
  distractors(inst) {
    const v = inst.values
    if (v.length === 2) {
      const [a, b] = v
      return [
        roundTo2((a + b) / 2), // average of times
        roundTo2(a + b), // sum of times
        roundTo2(a * b / Math.abs(a - b) || 1), // difference slip
      ]
    }
    if (v.length === 3) {
      const [a, b, t] = v
      return [
        roundTo2((a * b) / (a + b)), // join ignored
        roundTo2(t + (a * b) / (a + b)), // remainder at combined rate but from full job
        roundTo2(a + b + t), // everything added
      ]
    }
    const [a, b, c] = v
    const together = roundTo2(((a as number) * (b as number) * (c as number)) / ((a as number) * (b as number) + (b as number) * (c as number) + (a as number) * (c as number)))
    return [
      roundTo2(((a as number) + (b as number) + (c as number)) / 3), // average of times
      roundTo2(together === 0 ? 1 : together * 1.05 + 0.1), // near-miss rate slip
      roundTo2((a as number) + (b as number) + (c as number)), // sum
    ]
  },
}

// ---------------------------------------------------------------------------
// 7. Counting and permutations
// ---------------------------------------------------------------------------

const countingPermutation: NumericTemplateSpec = {
  id: 'num-counting-permutation',
  title: 'Counting and arrangements',
  description:
    'Arrangements of distinct objects (easy), block constraint with factorials (medium), arrangements with a pair kept together (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['counting', 'permutations-and-combinations'],
  minCount: 1,
  maxCount: 30,
  natTolerance: 0.01,
  natToleranceMode: 'absolute',
  natPrecision: 0,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Counting',
      subtopic: 'counting', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-cs-original',
      paper: 'I', syllabusUnit: null, gateSection: 'engineering-mathematics',
      subject: 'Engineering Mathematics', topicName: 'Discrete Mathematics: Combinatorics',
      subtopic: 'counting', marks: 1, taxonomyId: 'GATE-CS-S01',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-da-original',
      paper: 'I', syllabusUnit: null, gateSection: 'data-science-ai',
      subject: 'Data Science & Artificial Intelligence', topicName: 'Probability and Statistics: Counting',
      subtopic: 'counting', marks: 1, taxonomyId: 'GATE-DA-S01',
    },
  ],
  generate(rng, difficulty) {
    const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1))
    if (difficulty === 'easy') {
      const n = rng.int(4, 7)
      const answer = factorial(n)
      return {
        values: [n], stemDecimals: [0],
        answer, answerDecimals: 0, answerUnit: 'ways', rupees: false,
        evidenceExpression: `${productTerms(n)}`,
        steps: [
          `Each of the ${n} distinct volumes can be chosen in ${n}, ${n - 1}, ... positions: the count is ${n}!`,
          `${n}! = ${productTerms(n, ' x ')} = ${answer}.`,
          'All objects are distinct here, so no division by symmetry is needed.',
        ],
        meta: { kind: 'linear-arrangement' },
      }
    }
    if (difficulty === 'medium') {
      const n = rng.int(5, 7)
      const k = rng.int(2, 3)
      const answer = factorial(n - k + 1) * factorial(k)
      return {
        values: [n, k], stemDecimals: [0, 0],
        answer, answerDecimals: 0, answerUnit: 'ways', rupees: false,
        evidenceExpression: `${productTerms(n - k + 1)}*${productTerms(k)}`,
        steps: [
          `Treat the ${k} volumes that must stand together as a single block.`,
          `The block and the remaining ${n - k} volumes make ${n - k + 1} objects with (${n - k + 1})! = ${factorial(n - k + 1)} arrangements.`,
          `The block internally permutes in ${k}! = ${factorial(k)} ways, giving ${factorial(n - k + 1)} x ${factorial(k)} = ${answer} arrangements.`,
        ],
        meta: { kind: 'block' },
      }
    }
    const n = rng.int(4, 6)
    const pairs = 2
    const answer = factorial(n - 1) * factorial(2)
    return {
      values: [n], stemDecimals: [0],
      answer, answerDecimals: 0, answerUnit: 'ways', rupees: false,
      evidenceExpression: `${productTerms(n - 1)}*2`,
      steps: [
        `Keep the two specific discs together: treat them as one glued object.`,
        `The glued object and the other ${n - 2} discs form ${n - 1} objects with (${n - 1})! = ${factorial(n - 1)} arrangements.`,
        `The glued pair can swap internally in 2! = 2 ways, so the total is ${factorial(n - 1)} x 2 = ${answer}.`,
      ],
      meta: { kind: 'pair-together', pairs },
    }
  },
  renderStem(inst) {
    const v = inst.values
    const kind = String(inst.meta.kind)
    if (kind === 'linear-arrangement') {
      return `In how many different ways can ${v[0]} distinct volumes be arranged on a single shelf?`
    }
    if (kind === 'block') {
      const [n, k] = v
      return `A librarian must arrange ${n} distinct volumes on a shelf, but ${k} particular volumes must always stand next to each other. In how many ways can the arrangement be done?`
    }
    const [n] = v
    return `A DJ has ${n} distinct music discs and must play them one after another, with the constraint that two specific discs are played consecutively. In how many orders can the discs be played?`
  },
  distractors(inst) {
    const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1))
    const v = inst.values
    if (v.length === 1) {
      const n = v[0] as number
      return [
        factorial(n) / 2, // circular slip
        factorial(n - 1), // one object forgotten
        n * (n - 1), // partial product
      ]
    }
    if (v.length === 2) {
      const [n, k] = v
      return [
        factorial(n - k + 1), // internal block order forgotten
        factorial(n), // constraint forgotten
        factorial(n - k + 1) * k, // block permutations mistaken for k
      ]
    }
    const n = v[0] as number
    return [
      factorial(n - 1), // internal swap forgotten
      factorial(n), // constraint forgotten
      factorial(n - 1) * 4, // over-counted internal order
    ]
  },
}

// ---------------------------------------------------------------------------
// 8. Elementary probability
// ---------------------------------------------------------------------------

const probabilityBasic: NumericTemplateSpec = {
  id: 'num-probability-basic',
  title: 'Elementary probability',
  description:
    'Exactly k heads in n tosses (easy), two-dice sum (medium), conditional counting with complement (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['probability', 'dice-probability'],
  minCount: 1,
  maxCount: 30,
  natTolerance: 0.001,
  natToleranceMode: 'absolute',
  natPrecision: 4,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Probability',
      subtopic: 'probability', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-cs-original',
      paper: 'I', syllabusUnit: null, gateSection: 'engineering-mathematics',
      subject: 'Engineering Mathematics', topicName: 'Probability: Discrete Outcomes',
      subtopic: 'probability', marks: 1, taxonomyId: 'GATE-CS-S01',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-da-original',
      paper: 'I', syllabusUnit: null, gateSection: 'data-science-ai',
      subject: 'Data Science & Artificial Intelligence', topicName: 'Probability and Statistics: Axioms and Events',
      subtopic: 'probability', marks: 1, taxonomyId: 'GATE-DA-S01',
    },
  ],
  generate(rng, difficulty) {
    const binomial = (n: number, k: number): number => {
      let result = 1
      for (let i = 0; i < k; i += 1) result = (result * (n - i)) / (i + 1)
      return Math.round(result)
    }
    if (difficulty === 'easy') {
      const n = rng.int(3, 5)
      const k = rng.int(1, n - 1)
      const cases = binomial(n, k)
      const answer = roundTo(cases / 2 ** n, 4)
      return {
        values: [n, k], stemDecimals: [0, 0],
        answer, answerDecimals: 4, answerUnit: '', rupees: false,
        evidenceExpression: `${cases}/pow(2,${n})`,
        steps: [
          `There are 2^${n} = ${2 ** n} equally likely head-tail sequences.`,
          `The number of sequences with exactly ${k} heads is C(${n},${k}) = ${cases}.`,
          `So the probability is ${cases}/${2 ** n} = ${answer.toFixed(4)}.`,
        ],
        meta: { kind: 'coins' },
      }
    }
    if (difficulty === 'medium') {
      const total = 36
      const target = rng.pick([4, 5, 6, 7, 8, 9, 10])
      const cases = target <= 7 ? target - 1 : 13 - target
      const answer = roundTo(cases / total, 4)
      return {
        values: [target], stemDecimals: [0],
        answer, answerDecimals: 4, answerUnit: '', rupees: false,
        evidenceExpression: `${cases}/36`,
        steps: [
          `Two fair dice give 6 x 6 = 36 equally likely ordered outcomes.`,
          `Outcomes summing to ${target} are ${cases} in number.`,
          `The probability is ${cases}/36 = ${answer.toFixed(4)}.`,
        ],
        meta: { kind: 'dice-sum' },
      }
    }
    const good = rng.int(3, 6)
    const bad = rng.int(2, 5)
    const total = good + bad
    const drawTwo = rng.pick([2])
    void drawTwo
    const atLeastOneGood = 1 - (bad / total) * ((bad - 1) / (total - 1))
    const answer = roundTo(atLeastOneGood, 4)
    return {
      values: [good, bad, 2], stemDecimals: [0, 0, 0],
      answer, answerDecimals: 4, answerUnit: '', rupees: false,
      evidenceExpression: `1-${bad}/${total}*(${bad}-1)/(${total}-1)`,
      steps: [
        `The box holds ${good} working and ${bad} defective units, ${total} in total.`,
        `P(both drawn units are defective) = (${bad}/${total}) x (${bad - 1}/${total - 1}) = ${roundTo((bad / total) * ((bad - 1) / (total - 1)), 4).toFixed(4)}.`,
        `The complement gives P(at least one working) = 1 - ${roundTo((bad / total) * ((bad - 1) / (total - 1)), 4).toFixed(4)} = ${answer.toFixed(4)}.`,
      ],
      meta: { kind: 'at-least-one' },
    }
  },
  renderStem(inst) {
    const v = inst.values
    if (inst.meta.kind === 'coins') {
      const [n, k] = v
      return `A fair coin is tossed ${n} times. What is the probability of getting exactly ${k} heads (correct to four decimal places)?`
    }
    if (inst.meta.kind === 'dice-sum') {
      const [target] = v
      return `Two fair dice are rolled together. What is the probability that the sum of the two numbers shown is exactly ${target} (correct to four decimal places)?`
    }
    const [good] = v
    return `A quality box contains ${good} working units and ${inst.values[1]} defective units. Two units are drawn at random without replacement. What is the probability that at least one of them is working (correct to four decimal places)?`
  },
  distractors(inst) {
    if (inst.meta.kind === 'coins') {
      const [n, k] = inst.values
      const cases = binomialC(n as number, k as number)
      return [
        roundTo((cases - 1) / 2 ** (n as number), 4), // off-by-one cases
        roundTo(1 / 2 ** (n as number), 4), // single sequence
        roundTo((cases + 1) / 2 ** (n as number), 4), // overcount
      ]
    }
    if (inst.meta.kind === 'dice-sum') {
      const target = inst.values[0] as number
      const cases = target <= 7 ? target - 1 : 13 - target
      return [
        roundTo(cases / 6, 4), // ordered slip
        roundTo((cases + 1) / 36, 4), // miscount
        roundTo((cases - 1) / 36, 4), // undercount
      ]
    }
    const [good, bad] = inst.values
    const total = (good as number) + (bad as number)
    const exactOne = ((good as number) / total) * ((bad as number) / (total - 1)) + ((bad as number) / total) * ((good as number) / (total - 1))
    return [
      roundTo(exactOne, 4), // exactly-one misread as at-least-one
      roundTo((good as number) / total, 4), // single-draw probability
      roundTo(((good as number) / total) ** 2, 4), // with-replacement square
    ]
  },
}

/** Product 1*2*...*n rendered for evidence or explanations. */
function productTerms(n: number, separator = '*'): string {
  const parts: string[] = []
  for (let i = 1; i <= Math.max(1, Math.floor(n)); i += 1) parts.push(String(i))
  return parts.join(separator)
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

function binomialC(n: number, k: number): number {
  let result = 1
  for (let i = 0; i < k; i += 1) result = (result * (n - i)) / (i + 1)
  return Math.round(result)
}

// ---------------------------------------------------------------------------
// 9. Arithmetic and geometric series
// ---------------------------------------------------------------------------

const seriesApGp: NumericTemplateSpec = {
  id: 'num-series-ap-gp',
  title: 'Arithmetic and geometric series',
  description:
    'Sum of an arithmetic series (easy), nth term of a geometric-like growth (medium), sum of a geometric series (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['series', 'progressions'],
  minCount: 1,
  maxCount: 30,
  natTolerance: 0.01,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Series',
      subtopic: 'series', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Series',
      subtopic: 'series', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Series',
      subtopic: 'series', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    if (difficulty === 'easy') {
      const first = rng.int(2, 12)
      const diff = rng.int(3, 9)
      const n = rng.int(8, 15)
      const last = first + (n - 1) * diff
      const answer = (n * (first + last)) / 2
      return {
        values: [first, diff, n], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 0, answerUnit: '', rupees: false,
        evidenceExpression: `${n}*(${first}+${last})/2`,
        steps: [
          `The row of seats starts at ${first} and grows by ${diff} each time for ${n} rows.`,
          `The last row has ${first} + (${n}-1) x ${diff} = ${last} seats.`,
          `The total is n/2 x (first + last) = ${n}/2 x (${first} + ${last}) = ${answer}.`,
        ],
        meta: { kind: 'ap-sum' },
      }
    }
    if (difficulty === 'medium') {
      const first = rng.int(2, 6)
      const ratio = rng.int(2, 4)
      const n = rng.int(4, 7)
      const answer = first * ratio ** n
      return {
        values: [first, ratio, n], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 0, answerUnit: '', rupees: false,
        evidenceExpression: `${first}*pow(${ratio},${n})`,
        steps: [
          `The culture initially measures ${first} thousand cells, which is the value at hour 0.`,
          `Each hour multiplies the size by ${ratio}, so after ${n} hours the size is ${first} x ${ratio}^${n}.`,
          `That evaluates to ${answer} thousand cells.`,
        ],
        meta: { kind: 'gp-term' },
      }
    }
    const first = rng.int(1, 5)
    const ratio = 0.5
    const n = rng.int(5, 8)
    const answer = roundTo(first * (1 - ratio ** n) / (1 - ratio), 4)
    return {
      values: [first, 2, n], stemDecimals: [0, 0, 0],
      answer, answerDecimals: 4, answerUnit: 'metres', rupees: false,
      evidenceExpression: `${first}*(1-pow(0.5,${n}))/(1-0.5)`,
      steps: [
        `The pendulum first swing covers ${first} m and each later swing is half the previous.`,
        `Total distance over ${n} swings = a x (1 - r^n)/(1 - r) with a = ${first}, r = 0.5.`,
        `That equals ${answer.toFixed(4)} metres.`,
      ],
      meta: { kind: 'gp-sum' },
    }
  },
  renderStem(inst) {
    const v = inst.values
    if (inst.meta.kind === 'ap-sum') {
      const [first, diff, n] = v
      return `An auditorium has ${first} seats in the first row, and every next row has ${diff} more seats than the previous row. If there are ${n} rows in total, how many seats does the auditorium have?`
    }
    if (inst.meta.kind === 'gp-term') {
      const [first, ratio, n] = v
      return `A bacterial culture initially measures ${first} thousand cells and grows by a factor of ${ratio} every hour. What is the size of the culture, in thousands of cells, after ${n} hours?`
    }
    const [first, , n] = v
    return `A pendulum swings ${first} metres on its first swing, and each subsequent swing covers half the distance of the previous one. What total distance, in metres, does it cover in ${n} swings (correct to four decimal places)?`
  },
  distractors(inst) {
    if (inst.meta.kind === 'ap-sum') {
      const [first, diff, n] = inst.values
      const last = (first as number) + ((n as number) - 1) * (diff as number)
      return [
        (n as number) * (first as number + last) / 2 + (diff as number), // off by d
        (n as number) * (first as number) * 2, // wrong formula
        (first as number + last) * 2, // half the terms
      ]
    }
    if (inst.meta.kind === 'gp-term') {
      const [first, ratio, n] = inst.values
      return [
        (first as number) * (ratio as number) ** ((n as number) - 1), // exponent off by one
        (first as number) * (ratio as number) * (n as number), // linear growth
        (first as number) + (ratio as number) ** (n as number), // addition slip
      ]
    }
    const [first, , n] = inst.values
    return [
      roundTo((first as number) * 2, 4), // double first term
      roundTo((first as number) * (1 - 0.5 ** ((n as number) - 1)) / 0.5, 4), // n-1 terms
      roundTo((first as number) / (1 - 0.5), 4), // infinite sum
    ]
  },
}

// ---------------------------------------------------------------------------
// 10. Profit, loss and discount chain
// ---------------------------------------------------------------------------

const profitLoss: NumericTemplateSpec = {
  id: 'num-profit-loss',
  title: 'Profit, loss and discount chains',
  description:
    'Profit percent from cost and selling price (easy), marked-price discount chain (medium), equal-profit resell reasoning (hard).',
  responseTypes: ['single', 'numeric'],
  anchorTags: ['profit-and-loss', 'discount'],
  minCount: 1,
  maxCount: 40,
  natTolerance: 0.05,
  natToleranceMode: 'absolute',
  natPrecision: 2,
  topics: [
    {
      family: 'UGC_NET', examName: 'UGC NET', bankCode: 'ugc-net-original',
      paper: 'I', syllabusUnit: 'P1-U05', gateSection: null,
      subject: 'General Paper I', topicName: 'Mathematical Aptitude: Profit and Loss',
      subtopic: 'profit-and-loss', marks: 2, taxonomyId: 'UGC-P1-U05',
    },
    {
      family: 'GATE', examName: 'GATE CS & IT', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Profit and Loss',
      subtopic: 'profit-and-loss', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
    {
      family: 'GATE', examName: 'GATE DS & AI', bankCode: 'gate-general-aptitude',
      paper: 'I', syllabusUnit: null, gateSection: 'general-aptitude',
      subject: 'General Aptitude', topicName: 'Quantitative Aptitude: Profit and Loss',
      subtopic: 'profit-and-loss', marks: 1, taxonomyId: 'GATE-GA-S02',
    },
  ],
  generate(rng, difficulty) {
    if (difficulty === 'easy') {
      const cost = rng.pick([250, 400, 500, 600, 750, 800, 1000])
      const profitPct = rng.pick([5, 8, 10, 12, 15, 20, 25])
      const answer = roundTo2(cost * (1 + profitPct / 100))
      return {
        values: [cost, profitPct], stemDecimals: [0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `${cost}*(1+${profitPct}/100)`,
        steps: [
          `The cost price is Rs. ${cost.toFixed(2)}.`,
          `A profit of ${profitPct}% of the cost is Rs. ${roundTo2(cost * profitPct / 100).toFixed(2)}.`,
          `The selling price is Rs. ${cost.toFixed(2)} + Rs. ${roundTo2(cost * profitPct / 100).toFixed(2)} = Rs. ${answer.toFixed(2)}.`,
        ],
        meta: { kind: 'sp-from-profit' },
      }
    }
    if (difficulty === 'medium') {
      const cost = rng.pick([800, 1000, 1200, 1500, 2000])
      const markup = rng.pick([25, 40, 50, 60, 75])
      const discount = rng.pick([10, 12, 15, 20, 25])
      const marked = roundTo2(cost * (1 + markup / 100))
      const answer = roundTo2(marked * (1 - discount / 100))
      return {
        values: [cost, markup, discount], stemDecimals: [0, 0, 0],
        answer, answerDecimals: 2, answerUnit: '', rupees: true,
        evidenceExpression: `${cost}*(1+${markup}/100)*(1-${discount}/100)`,
        steps: [
          `The shopkeeper marks the item up by ${markup}%: Rs. ${cost.toFixed(2)} x (1 + ${markup}/100) = Rs. ${marked.toFixed(2)}.`,
          `A discount of ${discount}% applies to the MARKED price, not the cost: Rs. ${marked.toFixed(2)} x (1 - ${discount}/100) = Rs. ${answer.toFixed(2)}.`,
          `The effective profit on cost is Rs. ${roundTo2(answer - cost).toFixed(2)}.`,
        ],
        meta: { kind: 'markup-discount' },
      }
    }
    const cost = rng.pick([500, 800, 1000, 1200])
    const profitPct = rng.pick([10, 20, 25])
    const answer = roundTo2(cost * (1 + profitPct / 100) * (1 + profitPct / 100))
    return {
      values: [cost, profitPct], stemDecimals: [0, 0],
      answer, answerDecimals: 2, answerUnit: '', rupees: true,
      evidenceExpression: `${cost}*pow(1+${profitPct}/100,2)`,
      steps: [
        `The dealer sells the instrument to the first buyer at a ${profitPct}% profit: Rs. ${roundTo2(cost * (1 + profitPct / 100)).toFixed(2)}.`,
        `The first buyer resells it at a further ${profitPct}% profit on HIS purchase price: Rs. ${roundTo2(cost * (1 + profitPct / 100)).toFixed(2)} x (1 + ${profitPct}/100) = Rs. ${answer.toFixed(2)}.`,
        `Successive profit percentages always compound; the second profit is computed on the resold base, not the original cost.`,
      ],
      meta: { kind: 'resell-chain' },
    }
  },
  renderStem(inst) {
    const v = inst.values
    if (inst.meta.kind === 'sp-from-profit') {
      const [cost, pct] = v
      return `A stationery shop buys a drafting kit for Rs. ${cost} and wants to earn a profit of ${pct}%. At what price should the kit be sold (in Rs.)?`
    }
    if (inst.meta.kind === 'markup-discount') {
      const [cost, markup, discount] = v
      return `A shop buys a calculator for Rs. ${cost}, marks it up by ${markup}%, and then gives a discount of ${discount}% on the marked price. What is the final selling price (in Rs.)?`
    }
    const [cost, pct] = v
    return `A music store buys an instrument for Rs. ${cost} and sells it at a profit of ${pct}%. The buyer later resells it at a further ${pct}% profit on his own purchase price. What price did the instrument fetch in the resale (in Rs.)?`
  },
  distractors(inst) {
    if (inst.meta.kind === 'sp-from-profit') {
      const [cost, pct] = inst.values
      return [
        roundTo2((cost as number) * (1 - (pct as number) / 100)), // loss instead of profit
        roundTo2((cost as number) + (pct as number)), // percentage points added
        roundTo2((cost as number) * (1 + (pct as number) / 1000)), // decimal slip
      ]
    }
    if (inst.meta.kind === 'markup-discount') {
      const [cost, markup, discount] = inst.values
      return [
        roundTo2((cost as number) * (1 + ((markup as number) - (discount as number)) / 100)), // additive
        roundTo2((cost as number) * (1 + (markup as number) / 100)), // discount dropped
        roundTo2((cost as number) * (1 - (discount as number) / 100)), // discount on cost
      ]
    }
    const [cost, pct] = inst.values
    return [
      roundTo2((cost as number) * (1 + (pct as number) / 100)), // single profit
      roundTo2((cost as number) * (1 + (2 * (pct as number)) / 100)), // doubled simple
      roundTo2((cost as number) + 2 * (pct as number) * (cost as number) / 1000), // decimal slip
    ]
  },
}

export const NUMERIC_TEMPLATE_SPECS: readonly NumericTemplateSpec[] = [
  percentageChange,
  averageComposite,
  ratioDivision,
  interest,
  speedTime,
  workRate,
  countingPermutation,
  probabilityBasic,
  seriesApGp,
  profitLoss,
]
