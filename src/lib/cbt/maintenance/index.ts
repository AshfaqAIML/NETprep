/**
 * Annual examination update and question-bank maintenance (Prompt 26 /
 * doc 38) — public surface.
 */

export {
  MaintenanceError,
  MAINTENANCE_DOC,
  assertMaintenanceActor,
  type MaintenanceActor,
  type MigrationPlanEntry,
  type PatternChange,
  type RenamedUnit,
  type SyllabusDiff,
  type SyllabusDiffSummary,
  type SyllabusUnitRef,
} from './types'

export {
  diffSyllabus,
  diffExamPattern,
  extractSyllabusUnits,
  summarizeDiff,
} from './syllabus-diff'

export {
  registerSourceDocument,
  reviewSourceDocument,
  listSourceDocuments,
  examYearReleaseReadiness,
  assertExamYearReleaseReadiness,
  sourceDocumentSchema,
  sourceReviewSchema,
  type ExamYearReleaseReadiness,
} from './source-watch'

export {
  planMigrationFromDiff,
  createMigrationPlan,
  applyMigrationPlan,
  rollbackMigrationPlan,
  listMigrationPlans,
  migrationPlanSchema,
  unitMappingSchema,
  type MigrationPlanInput,
} from './question-migration'

export {
  authorizeResultRevision,
  listResultRevisions,
  resultRevisionSchema,
  type ResultRevisionInput,
} from './result-revision'

export {
  archiveExamProfile,
  listExaminationArchive,
  getExaminationArchiveEntry,
  archiveYearSchema,
  type ArchiveYearInput,
} from './exam-archive'

export {
  buildYearlyReport,
  type YearlyReport,
  type YearlyReportRequest,
} from './yearly-report'

export {
  MAINTENANCE_STAGES,
  openMaintenanceCycle,
  advanceMaintenanceCycle,
  rollbackMaintenanceCycleStage,
  maintenanceCycleContext,
  listMaintenanceCycles,
  cycleSchema,
  advanceSchema,
  rollbackSchema,
  type MaintenanceStage,
} from './workflow'

export {
  recordSyllabusChange,
  reviewSyllabusChange,
  listSyllabusChanges,
  recordChangeSchema,
  reviewChangeSchema,
} from './record-change'
