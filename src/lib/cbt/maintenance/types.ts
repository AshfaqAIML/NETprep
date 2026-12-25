/**
 * Annual examination update and question-bank maintenance (Prompt 26 / doc 38).
 *
 * Shared types and the maintenance error class. The maintenance subsystem
 * exists so CS Prep can adopt future examination years without breaking
 * existing question banks or candidate results:
 *
 *   - official source monitoring feeds a review gate that must clear before
 *     a NEW exam-year profile version may be published;
 *   - syllabus changes are DETECTED as structured diffs between profile
 *     versions, never guessed;
 *   - question mapping migration is planned, audited and reversible, and
 *     never rewrites the frozen papers or results of past attempts;
 *   - authorized corrections of a submitted result are recorded as separate
 *     auditable revisions — the original result is never recalculated in
 *     place;
 *   - completed examination years are archived and reported year-over-year.
 */

export const MAINTENANCE_DOC = 'docs/cbt/38-annual-maintenance.md'

/** Maintenance error carrying an HTTP-like status and a machine code. */
export class MaintenanceError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'MaintenanceError'
    this.status = status
    this.code = code
  }
}

/** One syllabus unit/topic as declared by an examination profile. */
export interface SyllabusUnitRef {
  /** Stable unit code ('P2-U01') or leaf section code ('general-aptitude'). */
  code: string
  /** Human-readable unit name. */
  name: string
  /** Section the unit belongs to, when known. */
  sectionCode?: string | null
}

/** A structural pattern change between two profile versions. */
export interface PatternChange {
  /** Dotted path of the changed field, e.g. 'durationMinutes'. */
  path: string
  before: number | string | string[] | null
  after: number | string | string[] | null
}

/** A renamed syllabus unit (code replaced, name preserved). */
export interface RenamedUnit {
  from: SyllabusUnitRef
  to: SyllabusUnitRef
}

/** Structured syllabus + pattern diff between two profile versions. */
export interface SyllabusDiff {
  baseline: { code: string; version: string }
  candidate: { code: string; version: string }
  addedUnits: SyllabusUnitRef[]
  removedUnits: SyllabusUnitRef[]
  renamedUnits: RenamedUnit[]
  addedSections: { id: string; code: string; name: string }[]
  removedSections: { id: string; code: string; name: string }[]
  patternChanges: PatternChange[]
}

/** Flat counts derived from a SyllabusDiff (DB column mirrors). */
export interface SyllabusDiffSummary {
  addedUnits: number
  removedUnits: number
  renamedUnits: number
  patternChanges: number
  hasRemovals: boolean
  hasChanges: boolean
}

/** One planned migration action on a single question. */
export interface MigrationPlanEntry {
  questionId: string
  questionCode: string | null
  /** 'remap' moves the question to a new unit; 'retire' archives it. */
  action: 'remap' | 'retire'
  /** Unit code the question is currently mapped to. */
  from: string
  /** Target unit code (null for 'retire'). */
  to: string | null
  reason: string
}

/** Actor identity for audited maintenance mutations. */
export interface MaintenanceActor {
  id: string
  role?: string
}

export function assertMaintenanceActor(actor: MaintenanceActor | undefined): void {
  if (!actor?.id) {
    throw new MaintenanceError(401, 'ACTOR_REQUIRED', 'An authenticated staff actor is required')
  }
}
