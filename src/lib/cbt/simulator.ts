/**
 * Simulation mode (Prompt 17) — exam-centre-style full-length CBT.
 *
 * The simulator is a pre-examination gate wrapped around the production
 * examination engine, never a parallel one. Every simulation profile is an
 * ordinary frozen engine profile (same registry, same start endpoint, same
 * session model, same answer persistence, same evaluator and result
 * pipeline); what the mode adds is the authentic exam-centre choreography —
 * candidate welcome screen, examination instructions, exam pattern, time
 * and marks details, system compatibility check and an explicit start
 * confirmation — before the candidate enters the regular runner.
 *
 * Branding fidelity: the module ships the CS Prep disclaimer text used by
 * the simulator screens. CS Prep never claims to be an official NTA or
 * GATE examination environment; it reproduces publicly documented patterns
 * under its own name.
 */

import {
  EXAM_PROFILES,
  getDefaultExamRegistry,
} from '../exam/profiles'
import type { ExamProfile } from '../exam/types'
import { CbtAttemptError } from './attempt'
import type { CbtIdentity } from './candidate'
import { getCbtProfileDetail } from './catalogue'
import type {
  CbtProfileDetailResponse,
  CbtSimulatorCatalogueResponse,
  CbtSimulatorFact,
  CbtSimulatorPaperPart,
  CbtSimulatorProfileCard,
  CbtSimulatorProfileDetail,
  CbtSimulatorWelcome,
} from './types'

/**
 * The full-length simulation profiles. Each entry pairs an engine profile
 * code with the landing-card copy; everything else (duration, counts,
 * marks, formats, negative marking) is read from the frozen profile so the
 * card can never drift from the paper the engine would actually assemble.
 */
const SIMULATOR_PROFILES: Array<{
  code: string
  tagline: string
  shortTitle: string
  /** Order matters: UGC NET first, then the two GATE simulations. */
  order: number
}> = [
  {
    code: 'UGC-NET-DEC-2026',
    shortTitle: 'UGC NET (CS)',
    tagline: 'Paper I + Paper II · 150 questions · 300 marks · no negative marking',
    order: 1,
  },
  {
    code: 'GATE-CS-2027',
    shortTitle: 'GATE CS & IT',
    tagline: '65 questions · 100 marks · MCQ, MSQ and NAT · virtual calculator',
    order: 2,
  },
  {
    code: 'GATE-DA-2027',
    shortTitle: 'GATE DS & AI',
    tagline: '65 questions · 100 marks · MCQ, MSQ and NAT · virtual calculator',
    order: 3,
  },
]

/** CS Prep's own branding and the mandatory not-official disclaimer. */
export const SIMULATOR_DISCLAIMER: string[] = [
  'This is the CS Prep CBT Simulator — a practice environment published by CS Prep.',
  'CS Prep is not affiliated with NTA, UGC, IIT Madras or the GATE committee, and this is not an official NTA or GATE examination system.',
  'Question papers follow the publicly documented official patterns; questions are authored, reviewed and versioned by CS Prep.',
]

export function simulatorWelcome(candidateName: string): CbtSimulatorWelcome {
  return {
    title: 'CS Prep CBT Simulator',
    intro: [
      `Welcome, ${candidateName}.`,
      'The simulator reproduces the exam-centre experience: a welcome screen, the examination instructions, the exam pattern, time and marks details, a system compatibility check and a final confirmation before your paper begins.',
      'Once you confirm, the simulation runs on the same examination engine as every CS Prep mock test: a server-controlled countdown, an authentic exam workspace, per-save persistence and the standard evaluator.',
      'The paper is full-length and timed exactly like the real examination — set aside the full session before you start.',
    ],
    disclaimer: [...SIMULATOR_DISCLAIMER],
  }
}

function simulatorProfile(code: string): ExamProfile | null {
  const registry = getDefaultExamRegistry()
  const profile = EXAM_PROFILES.find((candidate) => candidate.code === code)
  if (!profile) return null
  const resolved =
    registry.get(profile.code, profile.version) ?? registry.get(profile.code)
  if (!resolved || resolved.status !== 'published') return null
  return resolved
}

/** Does the marking scheme penalise wrong single-correct answers? */
export function hasNegativeMarking(profile: ExamProfile): boolean {
  return profile.marking.incorrect.single.mode !== 'none'
}

function penaltySummary(profile: ExamProfile): string {
  const single = profile.marking.incorrect.single
  if (single.mode === 'none') return 'No negative marking'
  return `MCQ penalty of ${single.fraction.numerator}/${single.fraction.denominator} of the question marks; MSQ and NAT answers carry no penalty`
}

/**
 * Top-level paper parts shown on the pattern step: UGC NET exposes Paper I
 * and Paper II; a GATE paper exposes General Aptitude plus the subject
 * component.
 */
export function simulatorPaperParts(profile: ExamProfile): CbtSimulatorPaperPart[] {
  return profile.sections.map((section) => {
    const questionCount =
      section.questionCount ??
      section.questionRules.reduce((sum, rule) => sum + (rule.count ?? 0), 0)
    return {
      code: section.code,
      name: section.name,
      questionCount,
      marks: section.marks,
    }
  })
}

/**
 * Per-format question counts when every rule publishes one; GATE profiles
 * deliberately omit counts for rules the official pattern fixes by marks
 * only, in which case the formats are listed without counts.
 */
function formatCountsByType(profile: ExamProfile): string {
  const counts = new Map<string, number>()
  let complete = true
  for (const section of profile.sections) {
    for (const rule of section.questionRules) {
      if (rule.count === undefined) {
        complete = false
        continue
      }
      counts.set(rule.responseType, (counts.get(rule.responseType) ?? 0) + rule.count)
    }
  }
  const labels: Record<string, string> = {
    single: 'MCQ',
    multiple: 'MSQ',
    numeric: 'NAT',
  }
  if (!complete) {
    return profile.questionTypes.map((type) => labels[type] ?? type).join(', ')
  }
  return Array.from(counts.entries())
    .map(([type, count]) => `${labels[type] ?? type}: ${count}`)
    .join(' · ')
}

/** Exam-pattern facts for the pre-exam pattern step. */
export function simulatorPatternFacts(profile: ExamProfile): CbtSimulatorFact[] {
  const parts = simulatorPaperParts(profile)
  const facts: CbtSimulatorFact[] = [
    { label: 'Examination', value: profile.name },
    {
      label: 'Pattern',
      value:
        profile.metadata?.officialPattern === true
          ? 'Follows the publicly documented official pattern'
          : 'CS Prep practice pattern',
    },
    {
      label: 'Question formats',
      value: formatCountsByType(profile),
    },
    { label: 'Total questions', value: String(profile.totalQuestions) },
    { label: 'Total marks', value: String(profile.totalMarks) },
  ]
  for (const part of parts) {
    facts.push({
      label: `Section ${part.code}`,
      value: `${part.name} — ${part.questionCount} questions, ${part.marks} marks`,
    })
  }
  facts.push({
    label: 'Negative marking',
    value: penaltySummary(profile),
  })
  facts.push({
    label: 'Language',
    value: profile.language.bilingual
      ? 'English, with reviewed Hindi presentation where available; English text is authoritative'
      : 'English only',
  })
  facts.push({
    label: 'On-screen calculator',
    value:
      profile.navigation.calculator === 'virtual'
        ? 'Virtual scientific calculator provided in the workspace'
        : 'Not required for this paper',
  })
  return facts
}

/** Time and marks details for the pre-exam step of the same name. */
export function simulatorTimeAndMarksFacts(profile: ExamProfile): CbtSimulatorFact[] {
  const strategy = profile.marking.strategy
  return [
    {
      label: 'Session length',
      value: `${profile.durationMinutes} minutes (${(profile.durationMinutes / 60).toFixed(profile.durationMinutes % 60 === 0 ? 0 : 1)} hours), single session`,
    },
    {
      label: 'Clock',
      value: 'Server-controlled countdown; the paper is finalized automatically when it reaches zero',
    },
    {
      label: 'Marks per correct answer',
      value:
        profile.family === 'UGC_NET'
          ? '2 marks for every correct answer'
          : '1 or 2 marks per question as printed on the paper',
    },
    { label: 'Penalty for wrong answers', value: penaltySummary(profile) },
    {
      label: 'Answer saving',
      value: 'Every response is saved server-side as you work; progress survives refreshes and accidental closure',
    },
    {
      label: 'Evaluation',
      value: `Standard CS Prep evaluator${strategy ? ` (${strategy.id} v${strategy.version})` : ''}; the scored paper with full solutions is available after submission`,
    },
  ]
}

function cardFor(
  profile: ExamProfile,
  meta: (typeof SIMULATOR_PROFILES)[number],
  detail: CbtProfileDetailResponse,
): CbtSimulatorProfileCard {
  return {
    code: profile.code,
    title: profile.name,
    shortTitle: meta.shortTitle,
    family: profile.family,
    authority: profile.authority,
    tagline: meta.tagline,
    durationMinutes: profile.durationMinutes,
    totalQuestions: profile.totalQuestions,
    totalMarks: profile.totalMarks,
    questionTypes: [...profile.questionTypes],
    negativeMarking: hasNegativeMarking(profile),
    papers: simulatorPaperParts(profile),
    availability: detail.availability,
    activeAttempt: detail.activeAttempt,
  }
}

/**
 * Simulator landing data: welcome text plus one card per simulation profile,
 * carrying the same availability and active-attempt information the
 * mock-test catalogue shows.
 */
export async function getSimulatorCatalogue(
  identity: CbtIdentity,
  now: Date = new Date(),
): Promise<CbtSimulatorCatalogueResponse> {
  const profiles: CbtSimulatorProfileCard[] = []
  for (const meta of [...SIMULATOR_PROFILES].sort((a, b) => a.order - b.order)) {
    const profile = simulatorProfile(meta.code)
    if (!profile) continue
    const detail = await getCbtProfileDetail(identity, profile.code, now)
    profiles.push(cardFor(profile, meta, detail))
  }
  return {
    welcome: simulatorWelcome(identity.candidate.name),
    profiles,
    candidate: identity.candidate,
  }
}

/**
 * Full simulation gate for one profile: the ordinary engine profile detail —
 * identical to the mock-test instructions payload — extended with the
 * simulator welcome, pattern facts, time-and-marks facts and the profile's
 * own frozen instruction list.
 */
export async function getSimulatorProfileDetail(
  identity: CbtIdentity,
  code: string,
  now: Date = new Date(),
): Promise<CbtSimulatorProfileDetail> {
  const meta = SIMULATOR_PROFILES.find((candidate) => candidate.code === code)
  if (!meta) {
    throw new CbtAttemptError(
      404,
      'SIMULATOR_PROFILE_NOT_FOUND',
      `Simulation profile ${code} was not found`,
    )
  }
  const profile = simulatorProfile(code)
  if (!profile) {
    throw new CbtAttemptError(
      503,
      'SIMULATOR_PROFILE_UNAVAILABLE',
      `Simulation profile ${code} is currently unavailable`,
    )
  }
  const detail = await getCbtProfileDetail(identity, profile.code, now)
  return {
    code: profile.code,
    welcome: simulatorWelcome(identity.candidate.name),
    patternFacts: simulatorPatternFacts(profile),
    timeAndMarksFacts: simulatorTimeAndMarksFacts(profile),
    instructions: [...profile.instructions],
    detail,
  }
}
