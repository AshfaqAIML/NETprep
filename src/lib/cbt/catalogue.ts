/**
 * CBT catalogue: profile summaries, content availability and active attempts.
 *
 * The catalogue is computed from the same pool and availability rules used by
 * attempt creation, so a start button is never shown for a paper that cannot
 * actually be assembled.
 */

import { findSection, getLeafSections } from '../exam/blueprint'
import { EXAM_PROFILES, getDefaultExamRegistry } from '../exam/profiles'
import type { ExamProfile } from '../exam/types'
import { CbtAttemptError, listActiveAttempts } from './attempt'
import { availabilityForProfile } from './availability'
import type { CbtIdentity } from './candidate'
import {
  bankCodesForProfile,
  computePoolStats,
  loadCbtQuestionPool,
} from './question-pool'
import {
  blueprintRequirements,
} from '../exam-builder/allocation'
import {
  findManagedExamByCode,
  managedExamCardFor,
  managedExamCards,
  snapshotBlueprintOrThrow,
} from '../exam-builder/managed-attempt'
import { availabilityState as managedAvailabilityState } from '../exam-builder/managed-exams'
import { deriveProfileForManagedExam } from '../exam-builder/derived-profile'
import type {
  CbtCatalogueResponse,
  CbtManagedExamCard,
  CbtProfileDetailResponse,
  CbtProfileSummary,
  CbtSectionSummary,
} from './types'

function sectionSummaries(profile: ExamProfile): CbtSectionSummary[] {
  return getLeafSections(profile).map((node) => ({
    id: node.section.id,
    code: node.section.code,
    name: node.section.name,
    kind: node.section.kind,
    order: node.section.order,
    questionCount: node.section.questionCount,
    marks: node.section.marks,
    parentIds: [...node.parentIds],
    parentNames: node.parentIds.map(
      (parentId) => findSection(profile, parentId)?.name ?? parentId,
    ),
    questionTypes: Array.from(
      new Set(node.section.questionRules.map((rule) => rule.responseType)),
    ),
  }))
}

export function summarizeProfile(profile: ExamProfile): CbtProfileSummary {
  return {
    id: profile.id,
    code: profile.code,
    name: profile.name,
    shortName: profile.shortName,
    family: profile.family,
    authority: profile.authority,
    subjectCode: profile.subjectCode,
    subjectName: profile.subjectName,
    examYear: profile.examYear,
    session: profile.session,
    version: profile.version,
    status: profile.status,
    durationMinutes: profile.durationMinutes,
    totalQuestions: profile.totalQuestions,
    totalMarks: profile.totalMarks,
    questionTypes: [...profile.questionTypes],
    presentationTypes: [...profile.presentationTypes],
    sections: sectionSummaries(profile),
    marking: profile.marking,
    language: profile.language,
    navigation: profile.navigation,
    result: profile.result,
    ...(profile.accessibility ? { accessibility: profile.accessibility } : {}),
    instructions: [...profile.instructions],
    publishedAt: profile.publishedAt,
    effectiveFrom: profile.effectiveFrom,
    derivedPractice: profile.metadata?.standalonePractice === true,
    officialPattern: profile.metadata?.officialPattern === true,
    ...(profile.metadata ? { metadata: profile.metadata } : {}),
  }
}

function publishedProfiles(): ExamProfile[] {
  const registry = getDefaultExamRegistry()
  return EXAM_PROFILES.map((profile) => registry.get(profile.code, profile.version))
    .filter((profile): profile is ExamProfile => profile !== null)
    .filter((profile) => profile.status === 'published')
}

export async function getCbtCatalogue(
  identity: CbtIdentity,
  now: Date = new Date(),
): Promise<CbtCatalogueResponse> {
  // Availability must reflect each profile's own bank-scoped pool: a profile
  // listing bankCodes may see fewer deliverable questions than the global
  // pool. Profiles without bankCodes share the same (legacy) pool, so the
  // pool is loaded once per distinct bank-code signature and reused.
  const poolCache = new Map<string, ReturnType<typeof computePoolStats>>()
  const statsFor = async (profile: ExamProfile) => {
    const codes = bankCodesForProfile(profile)?.join('|') ?? ''
    const cached = poolCache.get(codes)
    if (cached) return cached
    const stats = computePoolStats(await loadCbtQuestionPool(profile))
    poolCache.set(codes, stats)
    return stats
  }

  const active = await listActiveAttempts(identity.userId, now)

  const entries: CbtCatalogueResponse['entries'] = []
  const upcoming: CbtCatalogueResponse['upcoming'] = []

  for (const profile of publishedProfiles()) {
    const summary = summarizeProfile(profile)
    const availability = availabilityForProfile(profile, await statsFor(profile))
    const activeAttempt = active[profile.code] ?? null
    if (availability.available) {
      entries.push({ profile: summary, availability, activeAttempt })
    } else {
      upcoming.push({ profile: summary, availability })
    }
  }

  // Admin-built examinations (Prompt 14) appear as profile-shaped entries so
  // the existing cards render them; the builder metadata rides alongside in
  // `managedExams` keyed by the start code.
  const managedExams: CbtManagedExamCard[] = await managedExamCards(identity.userId, now)
  for (const card of managedExams) {
    const detail = await managedEntryForCatalogue(identity, card.code, active, now).catch(() => null)
    if (!detail) continue
    // Open exams stay in the main grid even when gated (registration pending,
    // attempt limit, content shortfall) — the managed card explains the gate.
    // Future and closed exams list under "upcoming" with their window note.
    if (card.state === 'open') {
      entries.push({ ...detail.entry, activeAttempt: active[card.code] ?? null })
    } else {
      upcoming.push({ profile: detail.entry.profile, availability: detail.entry.availability })
    }
  }

  return {
    entries,
    upcoming,
    managedExams,
    candidate: identity.candidate,
  }
}

interface ManagedCatalogueEntry {
  profile: CbtProfileSummary
  availability: CbtCatalogueResponse['entries'][number]['availability']
}

async function managedEntryForCatalogue(
  identity: CbtIdentity,
  code: string,
  active: Record<string, Awaited<ReturnType<typeof listActiveAttempts>>[string]>,
  now: Date,
): Promise<{ entry: ManagedCatalogueEntry } | null> {
  const row = await findManagedExamByCode(code)
  if (!row || !row.snapshotJson) return null
  const detail = await getManagedExamDetail(identity, code, now)
  if (!detail) return null
  return {
    entry: {
      profile: detail.profile,
      availability: detail.availability,
    },
  }
}

/**
 * Candidate detail for an admin-built examination: a synthesized profile
 * summary over the frozen snapshot plus the builder card. Throws when the
 * exam is not visible to this candidate; returns null when the code is not
 * a managed exam at all (the caller falls back to profiles).
 */
export async function getManagedExamDetail(
  identity: CbtIdentity,
  code: string,
  now: Date = new Date(),
): Promise<(CbtProfileDetailResponse & { managed: CbtManagedExamCard }) | null> {
  const row = await findManagedExamByCode(code)
  if (!row) return null
  const state = managedAvailabilityState(row, now)
  if (state === 'hidden') {
    throw new CbtAttemptError(404, 'PROFILE_NOT_FOUND', `Examination ${code} was not found`)
  }
  if (row.visibility === 'staff') {
    throw new CbtAttemptError(403, 'STAFF_ONLY', 'This examination is staff-only')
  }

  const blueprint = snapshotBlueprintOrThrow(row)
  const registry = getDefaultExamRegistry()
  const base =
    registry.get(blueprint.baseProfileCode, row.baseProfileVersion ?? undefined) ??
    registry.get(blueprint.baseProfileCode)
  if (!base) {
    throw new CbtAttemptError(
      503,
      'BASE_PROFILE_UNAVAILABLE',
      `The base profile for ${row.title} is unavailable`,
    )
  }
  const derived = deriveProfileForManagedExam({
    code: row.code,
    title: row.title,
    blueprintVersion: row.blueprintVersion,
    blueprint,
    base,
  })
  const pool = await loadCbtQuestionPool(derived)
  const report = blueprintRequirements(blueprint, pool)
  const card = await managedExamCardFor(row, identity.userId, now)

  const availability = {
    available: state === 'open' && card.startable && report.available,
    requirements: report.requirements.map((line) => ({
      label: line.label,
      required: line.required,
      available: line.available,
      unit: 'questions' as const,
    })),
    ...(card.blockedReason ? { note: card.blockedReason } : {}),
  }

  const active = await listActiveAttempts(identity.userId, now)
  return {
    profile: summarizeProfile(derived),
    availability,
    candidate: identity.candidate,
    activeAttempt: active[row.code] ?? null,
    managed: card,
  }
}

export async function getCbtProfileDetail(
  identity: CbtIdentity,
  profileCode: string,
  now: Date = new Date(),
): Promise<CbtProfileDetailResponse> {
  // Managed examinations are keyed by their MX-... start code.
  const managed = await getManagedExamDetail(identity, profileCode, now).catch((error) => {
    if (error instanceof CbtAttemptError) throw error
    return null
  })
  if (managed) return managed

  const profile = getDefaultExamRegistry().get(profileCode)
  if (!profile || profile.status !== 'published') {
    throw new CbtAttemptError(
      404,
      'PROFILE_NOT_FOUND',
      `Examination profile ${profileCode} was not found`,
    )
  }

  const pool = await loadCbtQuestionPool(profile)
  const stats = computePoolStats(pool)
  const active = await listActiveAttempts(identity.userId, now)

  return {
    profile: summarizeProfile(profile),
    availability: availabilityForProfile(profile, stats),
    candidate: identity.candidate,
    activeAttempt: active[profile.code] ?? null,
  }
}
