'use client'

/**
 * Advanced examination builder UI (Prompt 14).
 *
 * Administrators compose examinations from the question banks through nine
 * selection levers (banks, syllabus units, topics, randomization, difficulty
 * distribution, question-type distribution, marks distribution, section-wise
 * configuration and full-length blueprints), configure delivery controls
 * (scheduling, registration windows, attempt limits, visibility, result
 * release), preview a seeded assembly, then publish — which freezes the
 * configuration so no later edit can change an exam candidates already hold.
 */

import * as React from 'react'
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Eye,
  FileArchive,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

// ---------------------------------------------------------------------------
// Types (mirrors of the server contracts)
// ---------------------------------------------------------------------------

interface SectionDraft {
  key: string
  name: string
  code: string
  count: number
  marksPerQuestion: number
  strategy: 'bank' | 'syllabus_unit' | 'topic' | 'pyq' | 'manual' | 'random'
  bankCodes: string[]
  syllabusUnits: string[]
  topicIds: string[]
  paperFilter: '' | 'I' | 'II'
  gateSection: string
  pyqYears: number[]
  questionIdsText: string
  difficulty: { easy: string; medium: string; hard: string }
  typeMix: { single: string; multiple: string; numeric: string }
  useMarksDistribution: boolean
  marksDistribution: { single: { count: string; marks: string }; multiple: { count: string; marks: string }; numeric: { count: string; marks: string } }
  allowDuplicates: boolean
  requireVerified: boolean
}

interface BlueprintDraft {
  mode: string
  baseProfileCode: string
  bankCodes: string[]
  randomization: {
    questionOrder: 'seeded' | 'fixed'
    optionOrder: 'seeded' | 'fixed'
    perAttemptSeed: boolean
    seed: string
  }
  durationMinutes: string
  negativeMarking: 'inherit' | 'none'
  instructionsText: string
  sections: SectionDraft[]
}

interface ControlsDraft {
  visibility: 'public' | 'link' | 'staff'
  availabilityStart: string
  availabilityEnd: string
  registrationRequired: boolean
  registrationStart: string
  registrationEnd: string
  attemptLimit: string
  resultRelease: 'auto' | 'manual' | 'scheduled'
  resultReleaseAt: string
}

interface ExamRow {
  id: string
  code: string
  title: string
  description: string
  mode: string
  modeLabel: string
  status: string
  visibility: string
  baseProfileCode: string
  totalQuestions: number
  totalMarks: number
  durationMinutes: number
  attemptLimit: number | null
  resultRelease: string
  availabilityStart: string | null
  availabilityEnd: string | null
  registrationRequired: boolean
  attempts: number
  submittedAttempts: number
  averageScore: number | null
  registrations: number
  createdAt: string
  publishedAt: string | null
}

interface CatalogData {
  profiles: Array<{
    code: string
    name: string
    shortName: string
    family: string
    version: string
    durationMinutes: number
    totalQuestions: number
    totalMarks: number
    questionTypes: string[]
  }>
  banks: Array<{ code: string; name: string; family: string }>
  syllabusUnits: Array<{ code: string; count: number }>
  topics: Array<{ id: string; name: string; unitName: string | null; count: number }>
  gateSections: Array<{ code: string; count: number }>
  pyqYears: number[]
  modes: Array<{ mode: string; label: string }>
}

interface PreviewData {
  code: string
  title: string
  source: 'draft' | 'snapshot'
  seed: number
  perAttemptSeed: boolean
  totalQuestions: number
  totalMarks: number
  duplicateCount: number
  sections: Array<{
    code: string
    name: string
    questionCount: number
    marks: number
    byType: Record<string, number>
    byDifficulty: Record<string, number>
  }>
  requirements: Array<{ label: string; required: number; available: number }>
  sampleQuestions: Array<{
    deliveredId: string
    questionCode: string | null
    sectionCode: string
    responseType: string
    difficulty: string
    marks: number
    previewText: string
  }>
  note: string
}

const MODE_LABELS: Record<string, string> = {
  full_length: 'Full-length mock test',
  sectional: 'Sectional exam',
  subject: 'Subject exam',
  topic: 'Topic exam',
  pyq: 'PYQ exam',
  pyq_full_paper: 'Previous-year full paper',
  adaptive: 'Adaptive practice',
  custom: 'Custom exam',
}

const SINGLE_SECTION_MODES = new Set(['sectional', 'subject', 'topic', 'pyq_full_paper', 'adaptive'])
const PYQ_MODES = new Set(['pyq', 'pyq_full_paper'])

// ---------------------------------------------------------------------------
// Draft factories + serialization
// ---------------------------------------------------------------------------

function newSection(): SectionDraft {
  return {
    key: Math.random().toString(36).slice(2),
    name: '',
    code: '',
    count: 10,
    marksPerQuestion: 2,
    strategy: 'random',
    bankCodes: [],
    syllabusUnits: [],
    topicIds: [],
    paperFilter: '',
    gateSection: '',
    pyqYears: [],
    questionIdsText: '',
    difficulty: { easy: '', medium: '', hard: '' },
    typeMix: { single: '', multiple: '', numeric: '' },
    useMarksDistribution: false,
    marksDistribution: {
      single: { count: '', marks: '' },
      multiple: { count: '', marks: '' },
      numeric: { count: '', marks: '' },
    },
    allowDuplicates: false,
    requireVerified: true,
  }
}

function newBlueprint(baseProfileCode: string): BlueprintDraft {
  return {
    mode: 'custom',
    baseProfileCode,
    bankCodes: [],
    randomization: { questionOrder: 'seeded', optionOrder: 'fixed', perAttemptSeed: true, seed: '' },
    durationMinutes: '',
    negativeMarking: 'inherit',
    instructionsText: '',
    sections: [newSection()],
  }
}

function newControls(): ControlsDraft {
  return {
    visibility: 'public',
    availabilityStart: '',
    availabilityEnd: '',
    registrationRequired: false,
    registrationStart: '',
    registrationEnd: '',
    attemptLimit: '',
    resultRelease: 'auto',
    resultReleaseAt: '',
  }
}

function slugCode(name: string, index: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 16)
  return slug || `sec-${index + 1}`
}

function num(value: string): number | undefined {
  if (value.trim() === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function serializeBlueprint(draft: BlueprintDraft): { blueprint: unknown; mode: string } {
  const sections = draft.sections.map((section, index) => {
    const code = section.code.trim() || slugCode(section.name, index)
    const difficulty =
      section.difficulty.easy !== '' || section.difficulty.medium !== '' || section.difficulty.hard !== ''
        ? {
            easy: num(section.difficulty.easy) ?? 0,
            medium: num(section.difficulty.medium) ?? 0,
            hard: num(section.difficulty.hard) ?? 0,
          }
        : null
    const typeMix =
      section.typeMix.single !== '' || section.typeMix.multiple !== '' || section.typeMix.numeric !== ''
        ? {
            single: num(section.typeMix.single) ?? 0,
            multiple: num(section.typeMix.multiple) ?? 0,
            numeric: num(section.typeMix.numeric) ?? 0,
          }
        : null
    const marksDistribution = section.useMarksDistribution
      ? (['single', 'multiple', 'numeric'] as const)
          .map((responseType) => ({
            responseType,
            count: num(section.marksDistribution[responseType].count) ?? 0,
            marks: num(section.marksDistribution[responseType].marks) ?? 1,
          }))
          .filter((entry) => entry.count > 0)
      : null
    const source: Record<string, unknown> = { strategy: section.strategy }
    if (section.bankCodes.length > 0) source.bankCodes = section.bankCodes
    if (section.syllabusUnits.length > 0) source.syllabusUnits = section.syllabusUnits
    if (section.topicIds.length > 0) source.topicIds = section.topicIds
    if (section.paperFilter) source.paper = section.paperFilter
    if (section.gateSection) source.gateSection = section.gateSection
    if (section.pyqYears.length > 0) source.pyqYears = section.pyqYears
    if (section.strategy === 'manual') {
      source.questionIds = section.questionIdsText
        .split(/[\n,]+/)
        .map((value) => value.trim())
        .filter((value) => value.length > 0)
    }
    return {
      id: code,
      code: code.toUpperCase().slice(0, 24),
      name: section.name.trim() || code,
      count: section.count,
      marksPerQuestion: section.marksPerQuestion,
      source,
      difficultyMix: difficulty,
      typeMix,
      marksDistribution,
      allowDuplicates: section.allowDuplicates,
      requireVerified: section.requireVerified,
    }
  })

  const blueprint = {
    schemaVersion: 1,
    mode: draft.mode,
    baseProfileCode: draft.baseProfileCode,
    bankCodes: draft.bankCodes,
    randomization: {
      questionOrder: draft.randomization.questionOrder,
      optionOrder: draft.randomization.optionOrder,
      perAttemptSeed: draft.randomization.perAttemptSeed,
      seed: draft.randomization.perAttemptSeed ? null : num(draft.randomization.seed) ?? null,
    },
    durationMinutes: draft.durationMinutes.trim() === '' ? null : num(draft.durationMinutes) ?? null,
    negativeMarking: draft.negativeMarking,
    instructions: draft.instructionsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0),
    sections,
  }
  return { blueprint, mode: draft.mode }
}

function serializeControls(controls: ControlsDraft): Record<string, unknown> {
  const data: Record<string, unknown> = {
    visibility: controls.visibility,
    availabilityStart: controls.availabilityStart || null,
    availabilityEnd: controls.availabilityEnd || null,
    registrationRequired: controls.registrationRequired,
    registrationStart: controls.registrationStart || null,
    registrationEnd: controls.registrationEnd || null,
    attemptLimit: controls.attemptLimit.trim() === '' ? null : num(controls.attemptLimit) ?? null,
    resultRelease: controls.resultRelease,
    resultReleaseAt: controls.resultReleaseAt || null,
  }
  return data
}

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  try {
    const date = new Date(iso)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
  } catch {
    return ''
  }
}

function loadBlueprintIntoDraft(blueprint: any, mode: string): BlueprintDraft {
  const draft = newBlueprint(blueprint.baseProfileCode)
  draft.mode = mode
  draft.bankCodes = Array.isArray(blueprint.bankCodes) ? blueprint.bankCodes : []
  draft.randomization = {
    questionOrder: blueprint.randomization?.questionOrder ?? 'seeded',
    optionOrder: blueprint.randomization?.optionOrder ?? 'fixed',
    perAttemptSeed: blueprint.randomization?.perAttemptSeed ?? true,
    seed: blueprint.randomization?.seed != null ? String(blueprint.randomization.seed) : '',
  }
  draft.durationMinutes = blueprint.durationMinutes != null ? String(blueprint.durationMinutes) : ''
  draft.negativeMarking = blueprint.negativeMarking ?? 'inherit'
  draft.instructionsText = Array.isArray(blueprint.instructions) ? blueprint.instructions.join('\n') : ''
  draft.sections = (blueprint.sections ?? []).map((section: any, index: number) => {
    const base = newSection()
    base.key = `${index}-${Math.random().toString(36).slice(2)}`
    base.name = section.name ?? ''
    base.code = section.code ?? ''
    base.count = section.count ?? 10
    base.marksPerQuestion = section.marksPerQuestion ?? 2
    base.strategy = section.source?.strategy ?? 'random'
    base.bankCodes = section.source?.bankCodes ?? []
    base.syllabusUnits = section.source?.syllabusUnits ?? []
    base.topicIds = section.source?.topicIds ?? []
    base.paperFilter = section.source?.paper ?? ''
    base.gateSection = section.source?.gateSection ?? ''
    base.pyqYears = section.source?.pyqYears ?? []
    base.questionIdsText = (section.source?.questionIds ?? []).join(', ')
    if (section.difficultyMix) {
      base.difficulty = {
        easy: String(section.difficultyMix.easy ?? ''),
        medium: String(section.difficultyMix.medium ?? ''),
        hard: String(section.difficultyMix.hard ?? ''),
      }
    }
    if (section.typeMix) {
      base.typeMix = {
        single: String(section.typeMix.single ?? ''),
        multiple: String(section.typeMix.multiple ?? ''),
        numeric: String(section.typeMix.numeric ?? ''),
      }
    }
    if (section.marksDistribution) {
      base.useMarksDistribution = true
      for (const entry of section.marksDistribution) {
        base.marksDistribution[entry.responseType as 'single'] = {
          count: String(entry.count),
          marks: String(entry.marks),
        }
      }
    }
    base.allowDuplicates = section.allowDuplicates === true
    base.requireVerified = section.requireVerified !== false
    return base
  })
  if (draft.sections.length === 0) draft.sections = [newSection()]
  return draft
}

function loadControlsIntoDraft(exam: any): ControlsDraft {
  const controls = newControls()
  controls.visibility = exam.visibility ?? 'public'
  controls.availabilityStart = toLocalInput(exam.availabilityStart)
  controls.availabilityEnd = toLocalInput(exam.availabilityEnd)
  controls.registrationRequired = exam.registrationRequired === true
  controls.registrationStart = toLocalInput(exam.registrationStart)
  controls.registrationEnd = toLocalInput(exam.registrationEnd)
  controls.attemptLimit = exam.attemptLimit != null ? String(exam.attemptLimit) : ''
  controls.resultRelease = exam.resultRelease ?? 'auto'
  controls.resultReleaseAt = toLocalInput(exam.resultReleaseAt)
  return controls
}

// ---------------------------------------------------------------------------
// Small UI atoms
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    draft: 'border-slate-300 bg-slate-50 text-slate-700',
    published: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    scheduled: 'border-sky-300 bg-sky-50 text-sky-800',
    archived: 'border-zinc-300 bg-zinc-100 text-zinc-600',
  }
  return (
    <Badge variant="outline" className={cn('rounded-none text-[10px] font-semibold uppercase tracking-wide', styles[status] ?? styles.draft)}>
      {status}
    </Badge>
  )
}

function StatTile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="border border-slate-200 bg-white px-3 py-2">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={cn('mt-0.5 text-lg font-bold tabular-nums leading-none', tone ?? 'text-slate-900')}>{value}</div>
    </div>
  )
}

function CheckList({
  options,
  selected,
  onToggle,
  max = 60,
}: {
  options: Array<{ value: string; label: string; hint?: string }>
  selected: string[]
  onToggle: (value: string) => void
  max?: number
}) {
  const [expanded, setExpanded] = React.useState(false)
  const visible = expanded ? options : options.slice(0, max)
  return (
    <div className="max-h-40 space-y-1 overflow-y-auto border border-slate-200 bg-white p-2">
      {visible.map((option) => (
        <label key={option.value} className="flex cursor-pointer items-start gap-2 text-[11px] leading-4">
          <Checkbox
            checked={selected.includes(option.value)}
            onCheckedChange={() => onToggle(option.value)}
            className="mt-0.5 h-3.5 w-3.5"
          />
          <span>
            <span className="font-medium text-slate-800">{option.label}</span>
            {option.hint && <span className="ml-1 text-slate-400">{option.hint}</span>}
          </span>
        </label>
      ))}
      {options.length > visible.length && (
        <button type="button" className="text-[10px] font-semibold text-sky-700 underline" onClick={() => setExpanded(true)}>
          show all {options.length}
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Section editor
// ---------------------------------------------------------------------------

function SectionEditor({
  section,
  index,
  catalog,
  mode,
  onChange,
  onRemove,
  canRemove,
}: {
  section: SectionDraft
  index: number
  catalog: CatalogData | null
  mode: string
  onChange: (next: SectionDraft) => void
  onRemove: () => void
  canRemove: boolean
}) {
  const [open, setOpen] = React.useState(index === 0)
  const update = (patch: Partial<SectionDraft>) => onChange({ ...section, ...patch })

  const toggleListValue = (field: 'bankCodes' | 'syllabusUnits' | 'topicIds', value: string) => {
    const current = section[field]
    update({
      [field]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    } as Partial<SectionDraft>)
  }

  return (
    <div className="border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
        <button type="button" onClick={() => setOpen(!open)} className="text-slate-500 hover:text-slate-800">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        <Input
          value={section.name}
          onChange={(event) => update({ name: event.target.value })}
          placeholder={`Section ${index + 1} name`}
          className="h-7 w-48 rounded-none border-slate-300 text-xs"
        />
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
          {section.code.trim() || slugCode(section.name, index)}
        </code>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[10px] text-slate-500">
            {section.count} Q · {section.useMarksDistribution ? 'custom marks' : `${section.count * section.marksPerQuestion} marks`}
          </span>
          {canRemove && (
            <button type="button" onClick={onRemove} className="text-red-500 hover:text-red-700" title="Remove section">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="space-y-3 px-3 py-3">
          <div className="flex flex-wrap gap-3">
            <div>
              <Label className="text-[10px] text-slate-500">Questions</Label>
              <Input
                type="number"
                min={1}
                max={200}
                value={section.count}
                onChange={(event) => update({ count: Math.max(1, Number(event.target.value) || 1) })}
                disabled={section.useMarksDistribution}
                className="h-7 w-20 rounded-none border-slate-300 text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] text-slate-500">Marks / question</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={section.marksPerQuestion}
                onChange={(event) => update({ marksPerQuestion: Math.max(1, Number(event.target.value) || 1) })}
                disabled={section.useMarksDistribution}
                className="h-7 w-20 rounded-none border-slate-300 text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] text-slate-500">Source strategy</Label>
              <Select
                value={section.strategy}
                onValueChange={(value) => update({ strategy: value as SectionDraft['strategy'] })}
              >
                <SelectTrigger className="h-7 w-52 rounded-none border-slate-300 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="random">Randomized selection</SelectItem>
                  <SelectItem value="bank">Existing question banks</SelectItem>
                  <SelectItem value="syllabus_unit">Syllabus-based selection</SelectItem>
                  <SelectItem value="topic">Topic-based selection</SelectItem>
                  <SelectItem value="pyq">PYQ questions</SelectItem>
                  <SelectItem value="manual">Hand-picked questions</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[10px] text-slate-500">Paper filter</Label>
              <Select
                value={section.paperFilter || 'any'}
                onValueChange={(value) => update({ paperFilter: value === 'any' ? '' : (value as 'I' | 'II') })}
              >
                <SelectTrigger className="h-7 w-24 rounded-none border-slate-300 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any</SelectItem>
                  <SelectItem value="I">Paper I</SelectItem>
                  <SelectItem value="II">Paper II</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[10px] text-slate-500">GATE area</Label>
              <Select value={section.gateSection || 'any'} onValueChange={(value) => update({ gateSection: value === 'any' ? '' : value })}>
                <SelectTrigger className="h-7 w-40 rounded-none border-slate-300 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any</SelectItem>
                  {(catalog?.gateSections ?? []).map((area) => (
                    <SelectItem key={area.code} value={area.code}>
                      {area.code} ({area.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {section.strategy === 'bank' && (
            <div>
              <Label className="text-[10px] text-slate-500">Question banks</Label>
              <CheckList
                options={(catalog?.banks ?? []).map((bank) => ({
                  value: bank.code,
                  label: bank.name,
                  hint: bank.code,
                }))}
                selected={section.bankCodes}
                onToggle={(value) => toggleListValue('bankCodes', value)}
              />
            </div>
          )}
          {section.strategy === 'syllabus_unit' && (
            <div>
              <Label className="text-[10px] text-slate-500">Syllabus units</Label>
              <CheckList
                options={(catalog?.syllabusUnits ?? []).map((unit) => ({
                  value: unit.code,
                  label: unit.code,
                  hint: `(${unit.count} Q)`,
                }))}
                selected={section.syllabusUnits}
                onToggle={(value) => toggleListValue('syllabusUnits', value)}
              />
            </div>
          )}
          {section.strategy === 'topic' && (
            <div>
              <Label className="text-[10px] text-slate-500">Topics</Label>
              <CheckList
                options={(catalog?.topics ?? []).map((topic) => ({
                  value: topic.id,
                  label: topic.name,
                  hint: topic.unitName ? `${topic.unitName} · ${topic.count}Q` : `${topic.count}Q`,
                }))}
                selected={section.topicIds}
                onToggle={(value) => toggleListValue('topicIds', value)}
                max={25}
              />
            </div>
          )}
          {PYQ_MODES.has(mode) || section.strategy === 'pyq' ? (
            <div>
              <Label className="text-[10px] text-slate-500">PYQ years</Label>
              <div className="flex flex-wrap gap-2 border border-slate-200 bg-white p-2">
                {(catalog?.pyqYears ?? []).length === 0 && (
                  <span className="text-[11px] text-slate-400">No PYQ questions in the pool yet</span>
                )}
                {(catalog?.pyqYears ?? []).map((year) => (
                  <label key={year} className="flex cursor-pointer items-center gap-1 text-[11px]">
                    <Checkbox
                      checked={section.pyqYears.includes(year)}
                      onCheckedChange={() =>
                        update({
                          pyqYears: section.pyqYears.includes(year)
                            ? section.pyqYears.filter((y) => y !== year)
                            : [...section.pyqYears, year],
                        })
                      }
                      className="h-3.5 w-3.5"
                    />
                    {year}
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          {section.strategy === 'manual' && (
            <div>
              <Label className="text-[10px] text-slate-500">Question ids (comma or newline separated, in paper order)</Label>
              <Textarea
                value={section.questionIdsText}
                onChange={(event) => update({ questionIdsText: event.target.value })}
                placeholder="cktx..., ckty…"
                className="min-h-16 rounded-none border-slate-300 font-mono text-[11px]"
              />
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label className="text-[10px] text-slate-500">
                Difficulty distribution (blank = unconstrained{mode === 'adaptive' ? ', set by the adaptive ladder' : ''})
              </Label>
              <div className="flex gap-2">
                {(['easy', 'medium', 'hard'] as const).map((difficulty) => (
                  <div key={difficulty} className="flex items-center gap-1">
                    <span className="text-[10px] capitalize text-slate-600">{difficulty}</span>
                    <Input
                      type="number"
                      min={0}
                      value={section.difficulty[difficulty]}
                      disabled={mode === 'adaptive'}
                      onChange={(event) =>
                        update({ difficulty: { ...section.difficulty, [difficulty]: event.target.value } })
                      }
                      className="h-7 w-16 rounded-none border-slate-300 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-[10px] text-slate-500">Response-type distribution (blank = all single)</Label>
              <div className="flex gap-2">
                {(['single', 'multiple', 'numeric'] as const).map((responseType) => (
                  <div key={responseType} className="flex items-center gap-1">
                    <span className="text-[10px] uppercase text-slate-600">{responseType === 'single' ? 'MCQ' : responseType === 'multiple' ? 'MSQ' : 'NAT'}</span>
                    <Input
                      type="number"
                      min={0}
                      value={section.typeMix[responseType]}
                      onChange={(event) =>
                        update({ typeMix: { ...section.typeMix, [responseType]: event.target.value } })
                      }
                      className="h-7 w-16 rounded-none border-slate-300 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex items-center gap-2 text-[11px] text-slate-700">
              <Checkbox
                checked={section.useMarksDistribution}
                onCheckedChange={(checked) => update({ useMarksDistribution: checked === true })}
                className="h-3.5 w-3.5"
              />
              Custom marks distribution (mixed denominations)
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-[11px] text-slate-700">
                <Checkbox
                  checked={section.allowDuplicates}
                  onCheckedChange={(checked) => update({ allowDuplicates: checked === true })}
                  className="h-3.5 w-3.5"
                />
                Allow repeated questions
              </label>
              <label className="flex items-center gap-2 text-[11px] text-slate-700">
                <Checkbox
                  checked={section.requireVerified}
                  onCheckedChange={(checked) => update({ requireVerified: checked === true })}
                  className="h-3.5 w-3.5"
                />
                Verified questions only
              </label>
            </div>
          </div>

          {section.useMarksDistribution && (
            <div className="grid gap-2 border border-amber-200 bg-amber-50/50 p-2 md:grid-cols-3">
              {(['single', 'multiple', 'numeric'] as const).map((responseType) => (
                <div key={responseType} className="flex items-end gap-1">
                  <div>
                    <Label className="text-[9px] uppercase text-slate-500">
                      {responseType === 'single' ? 'MCQ' : responseType === 'multiple' ? 'MSQ' : 'NAT'} count
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      value={section.marksDistribution[responseType].count}
                      onChange={(event) =>
                        update({
                          marksDistribution: {
                            ...section.marksDistribution,
                            [responseType]: { ...section.marksDistribution[responseType], count: event.target.value },
                          },
                        })
                      }
                      className="h-7 w-16 rounded-none border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[9px] text-slate-500">marks each</Label>
                    <Input
                      type="number"
                      min={1}
                      value={section.marksDistribution[responseType].marks}
                      onChange={(event) =>
                        update({
                          marksDistribution: {
                            ...section.marksDistribution,
                            [responseType]: { ...section.marksDistribution[responseType], marks: event.target.value },
                          },
                        })
                      }
                      className="h-7 w-16 rounded-none border-slate-300 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Preview panel
// ---------------------------------------------------------------------------

function PreviewPanel({ examId }: { examId: string }) {
  const [preview, setPreview] = React.useState<PreviewData | null>(null)
  const [seedInput, setSeedInput] = React.useState('1234')
  const [loading, setLoading] = React.useState(false)

  const run = async () => {
    setLoading(true)
    try {
      const response = await api.adminPreviewExam(examId, /^\d+$/.test(seedInput) ? Number(seedInput) : undefined)
      setPreview(response.preview)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Preview failed')
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    void run()
  }, [examId])

  if (!preview) {
    return (
      <div className="flex items-center gap-2 border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Assembling preview…
      </div>
    )
  }

  return (
    <div className="space-y-3 border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="rounded-none border-sky-300 bg-sky-50 text-[10px] text-sky-800">
          {preview.source === 'snapshot' ? 'Frozen snapshot' : 'Editable draft'}
        </Badge>
        <span className="text-xs font-semibold text-slate-800">
          {preview.totalQuestions} Q · {preview.totalMarks} marks · seed {preview.seed}
          {preview.perAttemptSeed ? ' (re-seeded per attempt)' : ''}
        </span>
        {preview.duplicateCount > 0 && (
          <Badge variant="outline" className="rounded-none border-amber-300 bg-amber-50 text-[10px] text-amber-800">
            {preview.duplicateCount} repeated instance(s) allowed
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-1">
          <Input
            value={seedInput}
            onChange={(event) => setSeedInput(event.target.value)}
            className="h-7 w-24 rounded-none border-slate-300 font-mono text-xs"
            placeholder="seed"
          />
          <Button type="button" variant="outline" size="sm" className="h-7 rounded-none gap-1 text-xs" onClick={run} disabled={loading}>
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} Re-run
          </Button>
        </div>
      </div>
      <p className="text-[11px] text-slate-500">{preview.note}</p>

      {preview.sections.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-50 text-left text-[9px] uppercase tracking-wider text-slate-500">
                <th className="border border-slate-200 px-2 py-1">Section</th>
                <th className="border border-slate-200 px-2 py-1">Questions</th>
                <th className="border border-slate-200 px-2 py-1">Marks</th>
                <th className="border border-slate-200 px-2 py-1">By type</th>
                <th className="border border-slate-200 px-2 py-1">By difficulty</th>
              </tr>
            </thead>
            <tbody>
              {preview.sections.map((section) => (
                <tr key={section.code}>
                  <td className="border border-slate-200 px-2 py-1 font-medium text-slate-800">{section.code}</td>
                  <td className="border border-slate-200 px-2 py-1 tabular-nums">{section.questionCount}</td>
                  <td className="border border-slate-200 px-2 py-1 tabular-nums">{section.marks}</td>
                  <td className="border border-slate-200 px-2 py-1">
                    {Object.entries(section.byType).filter(([, n]) => n > 0).map(([type, n]) => `${type}:${n}`).join(' · ') || '—'}
                  </td>
                  <td className="border border-slate-200 px-2 py-1">
                    {Object.entries(section.byDifficulty).filter(([, n]) => n > 0).map(([d, n]) => `${d}:${n}`).join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {preview.requirements.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Pool requirements</div>
          <div className="grid gap-1 md:grid-cols-2">
            {preview.requirements.map((line, index) => (
              <div
                key={index}
                className={cn(
                  'flex items-center justify-between border px-2 py-0.5 text-[10px]',
                  line.available >= line.required
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                    : 'border-red-200 bg-red-50/60 text-red-700',
                )}
              >
                <span>{line.label}</span>
                <span className="font-mono tabular-nums">
                  {line.available}/{line.required}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {preview.sampleQuestions.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Sample questions</div>
          <ol className="space-y-1">
            {preview.sampleQuestions.map((question, index) => (
              <li key={question.deliveredId} className="flex gap-2 text-[11px] leading-4">
                <span className="w-5 shrink-0 text-right font-mono text-slate-400">{index + 1}.</span>
                <span>
                  <span className="font-mono text-[9px] text-slate-400">[{question.sectionCode}·{question.marks}m·{question.responseType}·{question.difficulty}]</span>{' '}
                  {question.previewText}
                  {question.questionCode && <span className="ml-1 text-slate-400">({question.questionCode})</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Manager
// ---------------------------------------------------------------------------

export function ExamBuilderManager() {
  const [exams, setExams] = React.useState<ExamRow[] | null>(null)
  const [catalog, setCatalog] = React.useState<CatalogData | null>(null)
  const [busy, setBusy] = React.useState(false)

  // Builder state
  const [editingId, setEditingId] = React.useState<string | null>(null) // null = closed, 'new' = creating
  const [title, setTitle] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [blueprint, setBlueprint] = React.useState<BlueprintDraft | null>(null)
  const [controls, setControls] = React.useState<ControlsDraft | null>(null)
  const [previewId, setPreviewId] = React.useState<string | null>(null)

  const reload = React.useCallback(async () => {
    setBusy(true)
    try {
      const [list, cat] = await Promise.all([api.adminExams(), api.adminExamCatalog()])
      setExams(list.exams)
      setCatalog(cat)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load examinations')
    } finally {
      setBusy(false)
    }
  }, [])

  React.useEffect(() => {
    void reload()
  }, [reload])

  const openCreate = () => {
    const firstProfile = catalog?.profiles[0]?.code ?? ''
    setEditingId('new')
    setTitle('')
    setDescription('')
    setBlueprint(newBlueprint(firstProfile))
    setControls(newControls())
    setPreviewId(null)
  }

  const openEdit = async (exam: ExamRow) => {
    try {
      const detail = await api.adminExam(exam.id)
      const row = detail.exam
      setEditingId(exam.id)
      setTitle(row.title)
      setDescription(row.description ?? '')
      setBlueprint(loadBlueprintIntoDraft(row.blueprint, row.mode))
      setControls(loadControlsIntoDraft(row))
      setPreviewId(null)
      if (row.status !== 'draft') {
        toast.info('Published configuration is protected — only delivery controls can be changed')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load exam')
    }
  }

  const closeBuilder = () => {
    setEditingId(null)
    setBlueprint(null)
    setControls(null)
    setPreviewId(null)
  }

  const save = async () => {
    if (!blueprint || !controls) return
    if (title.trim().length < 3) {
      toast.error('Title must be at least 3 characters')
      return
    }
    const { blueprint: serialized } = serializeBlueprint(blueprint)
    const payload = {
      title: title.trim(),
      description: description.trim(),
      ...(editingId !== 'new' ? {} : { mode: blueprint.mode }),
      blueprint: serialized,
      controls: serializeControls(controls),
    }
    setBusy(true)
    try {
      if (editingId === 'new') {
        const response = await api.adminCreateExam(payload)
        toast.success(`Draft created — ${response.exam.code}`)
        setEditingId(response.exam.id)
        setPreviewId(null)
      } else if (editingId) {
        const response = await api.adminUpdateExam(editingId, payload)
        toast.success(`Saved — ${response.exam.code}`)
      }
      await reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  const lifecycleAction = async (
    exam: ExamRow,
    action: 'publish' | 'unpublish' | 'archive' | 'release-results',
  ) => {
    setBusy(true)
    try {
      if (action === 'publish') await api.adminPublishExam(exam.id)
      if (action === 'unpublish') await api.adminUnpublishExam(exam.id)
      if (action === 'archive') await api.adminArchiveExam(exam.id)
      if (action === 'release-results') await api.adminReleaseExamResults(exam.id)
      toast.success(`${exam.code}: ${action.replace('-', ' ')} completed`)
      await reload()
    } catch (error) {
      const message = error instanceof ApiError ? error.message : error instanceof Error ? error.message : 'Action failed'
      toast.error(message, { description: action === 'publish' ? 'The pool must satisfy every requirement first' : undefined })
    } finally {
      setBusy(false)
    }
  }

  const stats = React.useMemo(() => {
    const rows = exams ?? []
    return {
      total: rows.length,
      drafts: rows.filter((row) => row.status === 'draft').length,
      live: rows.filter((row) => row.status === 'published').length,
      scheduled: rows.filter((row) => row.status === 'scheduled').length,
      archived: rows.filter((row) => row.status === 'archived').length,
      attempts: rows.reduce((sum, row) => sum + row.attempts, 0),
    }
  }, [exams])

  const updateSection = (index: number, next: SectionDraft) => {
    if (!blueprint) return
    const sections = [...blueprint.sections]
    sections[index] = { ...next, code: next.code || slugCode(next.name, index) }
    setBlueprint({ ...blueprint, sections })
  }

  const canAddSection =
    blueprint !== null && !(SINGLE_SECTION_MODES.has(blueprint.mode) && blueprint.sections.length >= 1)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
        <StatTile label="Exams" value={String(stats.total)} />
        <StatTile label="Drafts" value={String(stats.drafts)} tone="text-slate-600" />
        <StatTile label="Live" value={String(stats.live)} tone="text-emerald-700" />
        <StatTile label="Scheduled" value={String(stats.scheduled)} tone="text-sky-700" />
        <StatTile label="Archived" value={String(stats.archived)} tone="text-zinc-500" />
        <StatTile label="Attempts" value={String(stats.attempts)} tone="text-indigo-700" />
      </div>

      <div className="flex items-center gap-2">
        <Button size="sm" className="h-8 rounded-none gap-1 text-xs" onClick={openCreate} disabled={!catalog}>
          <Plus className="h-3.5 w-3.5" /> New examination
        </Button>
        <Button size="sm" variant="outline" className="h-8 rounded-none gap-1 text-xs" onClick={() => void reload()} disabled={busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
        </Button>
        <span className="text-[11px] text-slate-500">
          Draft → publish freezes the blueprint; attempts always run on the frozen snapshot.
        </span>
      </div>

      {/* Exam list */}
      <div className="space-y-2">
        {exams === null && <div className="border border-slate-200 bg-white px-3 py-6 text-center text-xs text-slate-400">Loading examinations…</div>}
        {exams?.length === 0 && (
          <div className="border border-dashed border-slate-300 bg-white px-3 py-8 text-center text-xs text-slate-400">
            No examinations built yet — create the first one.
          </div>
        )}
        {(exams ?? []).map((exam) => (
          <div key={exam.id} className="border border-slate-200 bg-white px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={exam.status} />
              <span className="text-sm font-semibold text-slate-900">{exam.title}</span>
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{exam.code}</code>
              <Badge variant="outline" className="rounded-none border-slate-300 text-[10px] text-slate-600">
                {exam.modeLabel || MODE_LABELS[exam.mode] || exam.mode}
              </Badge>
              <Badge variant="outline" className="rounded-none border-slate-300 text-[10px] text-slate-600">
                base: {exam.baseProfileCode}
              </Badge>
              <span className="text-[11px] text-slate-500">
                {exam.totalQuestions} Q · {exam.totalMarks} marks · {exam.durationMinutes} min
              </span>
              <span className="text-[11px] text-slate-400">
                {exam.attempts} attempts{exam.averageScore !== null ? ` · avg ${exam.averageScore}` : ''}
                {exam.registrationRequired ? ` · ${exam.registrations} registered` : ''}
                {exam.attemptLimit !== null ? ` · limit ${exam.attemptLimit}` : ''}
              </span>
              <div className="ml-auto flex flex-wrap items-center gap-1">
                <Button size="sm" variant="outline" className="h-7 rounded-none gap-1 text-[11px]" onClick={() => setPreviewId(previewId === exam.id ? null : exam.id)}>
                  <Eye className="h-3 w-3" /> Preview
                </Button>
                <Button size="sm" variant="outline" className="h-7 rounded-none gap-1 text-[11px]" onClick={() => void openEdit(exam)}>
                  <ClipboardList className="h-3 w-3" /> {exam.status === 'draft' ? 'Edit' : 'Controls'}
                </Button>
                {exam.status === 'draft' && (
                  <Button size="sm" className="h-7 rounded-none gap-1 bg-emerald-600 text-[11px] hover:bg-emerald-700" onClick={() => void lifecycleAction(exam, 'publish')} disabled={busy}>
                    <Send className="h-3 w-3" /> Publish
                  </Button>
                )}
                {(exam.status === 'published' || exam.status === 'scheduled') && exam.attempts === 0 && (
                  <Button size="sm" variant="outline" className="h-7 rounded-none gap-1 text-[11px]" onClick={() => void lifecycleAction(exam, 'unpublish')} disabled={busy}>
                    <Undo2 className="h-3 w-3" /> Unpublish
                  </Button>
                )}
                {(exam.status === 'published' || exam.status === 'scheduled') &&
                  (exam.resultRelease === 'manual' || exam.resultRelease === 'scheduled') && (
                    <Button size="sm" variant="outline" className="h-7 rounded-none gap-1 text-[11px]" onClick={() => void lifecycleAction(exam, 'release-results')} disabled={busy}>
                      <CheckCircle2 className="h-3 w-3" /> Release results
                    </Button>
                  )}
                {exam.status !== 'archived' && (
                  <Button size="sm" variant="outline" className="h-7 rounded-none gap-1 text-[11px] text-red-600 hover:text-red-700" onClick={() => void lifecycleAction(exam, 'archive')} disabled={busy}>
                    <FileArchive className="h-3 w-3" /> Archive
                  </Button>
                )}
              </div>
            </div>
            {previewId === exam.id && (
              <div className="mt-2">
                <PreviewPanel examId={exam.id} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Builder */}
      {blueprint && controls && (
        <Card className="rounded-none border-slate-300">
          <CardHeader className="border-b border-slate-200 bg-slate-50 py-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              {editingId === 'new' ? (
                <Plus className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4 text-slate-400" />
              )}
              {editingId === 'new' ? 'Build a new examination' : `Configure — ${title}`}
              <Badge variant="outline" className="ml-2 rounded-none border-slate-300 text-[10px] text-slate-600">
                {editingId === 'new' ? 'draft on create' : 'saved on submit'}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 py-4">
            {/* identity */}
            <div className="grid gap-3 md:grid-cols-4">
              <div className="md:col-span-2">
                <Label className="text-[10px] text-slate-500">Title</Label>
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Weekly Mock — Operating Systems"
                  className="h-8 rounded-none border-slate-300 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[10px] text-slate-500">Description (shown on the candidate card)</Label>
                <Input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="h-8 rounded-none border-slate-300 text-sm"
                />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Examination mode</Label>
                <Select value={blueprint.mode} onValueChange={(value) => setBlueprint({ ...blueprint, mode: value })}>
                  <SelectTrigger className="h-8 rounded-none border-slate-300 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(catalog?.modes ?? []).map((mode) => (
                      <SelectItem key={mode.mode} value={mode.mode}>
                        {mode.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Base profile (interface + marking defaults)</Label>
                <Select
                  value={blueprint.baseProfileCode}
                  onValueChange={(value) => setBlueprint({ ...blueprint, baseProfileCode: value })}
                >
                  <SelectTrigger className="h-8 rounded-none border-slate-300 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(catalog?.profiles ?? []).map((profile) => (
                      <SelectItem key={profile.code} value={profile.code}>
                        {profile.shortName} ({profile.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Duration (min, blank = base profile)</Label>
                <Input
                  type="number"
                  min={5}
                  max={300}
                  value={blueprint.durationMinutes}
                  onChange={(event) => setBlueprint({ ...blueprint, durationMinutes: event.target.value })}
                  className="h-8 rounded-none border-slate-300 text-sm"
                />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Negative marking</Label>
                <Select
                  value={blueprint.negativeMarking}
                  onValueChange={(value) => setBlueprint({ ...blueprint, negativeMarking: value as 'inherit' | 'none' })}
                >
                  <SelectTrigger className="h-8 rounded-none border-slate-300 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inherit">Inherit base profile</SelectItem>
                    <SelectItem value="none">No negative marking</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* randomization */}
            <div className="flex flex-wrap items-end gap-4 border border-slate-200 bg-slate-50/60 px-3 py-2">
              <div>
                <Label className="text-[10px] text-slate-500">Question order</Label>
                <Select
                  value={blueprint.randomization.questionOrder}
                  onValueChange={(value) =>
                    setBlueprint({
                      ...blueprint,
                      randomization: { ...blueprint.randomization, questionOrder: value as 'seeded' | 'fixed' },
                    })
                  }
                >
                  <SelectTrigger className="h-8 w-40 rounded-none border-slate-300 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="seeded">Seeded shuffle</SelectItem>
                    <SelectItem value="fixed">Fixed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Option order</Label>
                <Select
                  value={blueprint.randomization.optionOrder}
                  onValueChange={(value) =>
                    setBlueprint({
                      ...blueprint,
                      randomization: { ...blueprint.randomization, optionOrder: value as 'seeded' | 'fixed' },
                    })
                  }
                >
                  <SelectTrigger className="h-8 w-40 rounded-none border-slate-300 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="seeded">Seeded shuffle</SelectItem>
                    <SelectItem value="fixed">Fixed A-D</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center gap-2 pb-2 text-xs text-slate-700">
                <Checkbox
                  checked={blueprint.randomization.perAttemptSeed}
                  onCheckedChange={(checked) =>
                    setBlueprint({
                      ...blueprint,
                      randomization: { ...blueprint.randomization, perAttemptSeed: checked === true },
                    })
                  }
                  className="h-3.5 w-3.5"
                />
                Fresh paper per attempt
              </label>
              {!blueprint.randomization.perAttemptSeed && (
                <div>
                  <Label className="text-[10px] text-slate-500">Stable seed (same paper for everyone)</Label>
                  <Input
                    type="number"
                    value={blueprint.randomization.seed}
                    onChange={(event) =>
                      setBlueprint({
                        ...blueprint,
                        randomization: { ...blueprint.randomization, seed: event.target.value },
                      })
                    }
                    className="h-8 w-32 rounded-none border-slate-300 font-mono text-sm"
                  />
                </div>
              )}
              <div className="min-w-56 flex-1">
                <Label className="text-[10px] text-slate-500">Bank scope (whole paper; blank = global pool)</Label>
                <CheckList
                  options={(catalog?.banks ?? []).map((bank) => ({ value: bank.code, label: bank.name, hint: bank.code }))}
                  selected={blueprint.bankCodes}
                  onToggle={(value) =>
                    setBlueprint({
                      ...blueprint,
                      bankCodes: blueprint.bankCodes.includes(value)
                        ? blueprint.bankCodes.filter((v) => v !== value)
                        : [...blueprint.bankCodes, value],
                    })
                  }
                />
              </div>
            </div>

            {/* sections */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Sections ({blueprint.sections.length})
                </span>
                {SINGLE_SECTION_MODES.has(blueprint.mode) && (
                  <span className="text-[10px] text-amber-700">{MODE_LABELS[blueprint.mode]} builds exactly one section</span>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto h-7 rounded-none gap-1 text-[11px]"
                  onClick={() => setBlueprint({ ...blueprint, sections: [...blueprint.sections, newSection()] })}
                  disabled={!canAddSection}
                >
                  <Plus className="h-3 w-3" /> Add section
                </Button>
              </div>
              {blueprint.sections.map((section, index) => (
                <SectionEditor
                  key={section.key}
                  section={section}
                  index={index}
                  catalog={catalog}
                  mode={blueprint.mode}
                  onChange={(next) => updateSection(index, next)}
                  onRemove={() =>
                    setBlueprint({ ...blueprint, sections: blueprint.sections.filter((_, i) => i !== index) })
                  }
                  canRemove={blueprint.sections.length > 1}
                />
              ))}
            </div>

            {/* instructions */}
            <div>
              <Label className="text-[10px] text-slate-500">Extra instructions (one per line, appended after the base profile instructions)</Label>
              <Textarea
                value={blueprint.instructionsText}
                onChange={(event) => setBlueprint({ ...blueprint, instructionsText: event.target.value })}
                placeholder={'Attempt all questions.\nMarks per question are shown on screen.'}
                className="min-h-16 rounded-none border-slate-300 text-xs"
              />
            </div>

            {/* delivery controls */}
            <div className="grid gap-3 border border-slate-200 p-3 md:grid-cols-4">
              <div className="flex items-center gap-2 md:col-span-4">
                <CalendarClock className="h-4 w-4 text-slate-400" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Delivery controls (editable while live; never alter a delivered paper)
                </span>
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Visibility</Label>
                <Select value={controls.visibility} onValueChange={(value) => setControls({ ...controls, visibility: value as ControlsDraft['visibility'] })}>
                  <SelectTrigger className="h-8 rounded-none border-slate-300 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">Public catalogue</SelectItem>
                    <SelectItem value="link">Direct link only</SelectItem>
                    <SelectItem value="staff">Staff only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Available from</Label>
                <Input
                  type="datetime-local"
                  value={controls.availabilityStart}
                  onChange={(event) => setControls({ ...controls, availabilityStart: event.target.value })}
                  className="h-8 rounded-none border-slate-300 text-xs"
                />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Available until</Label>
                <Input
                  type="datetime-local"
                  value={controls.availabilityEnd}
                  onChange={(event) => setControls({ ...controls, availabilityEnd: event.target.value })}
                  className="h-8 rounded-none border-slate-300 text-xs"
                />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Attempt limit (blank = unlimited)</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={controls.attemptLimit}
                  onChange={(event) => setControls({ ...controls, attemptLimit: event.target.value })}
                  className="h-8 rounded-none border-slate-300 text-xs"
                />
              </div>
              <div className="flex items-center gap-2 md:col-span-2">
                <Checkbox
                  checked={controls.registrationRequired}
                  onCheckedChange={(checked) => setControls({ ...controls, registrationRequired: checked === true })}
                  className="h-3.5 w-3.5"
                />
                <span className="text-xs text-slate-700">Registration required</span>
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Registration window opens</Label>
                <Input
                  type="datetime-local"
                  value={controls.registrationStart}
                  onChange={(event) => setControls({ ...controls, registrationStart: event.target.value })}
                  className="h-8 rounded-none border-slate-300 text-xs"
                />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Registration window closes</Label>
                <Input
                  type="datetime-local"
                  value={controls.registrationEnd}
                  onChange={(event) => setControls({ ...controls, registrationEnd: event.target.value })}
                  className="h-8 rounded-none border-slate-300 text-xs"
                />
              </div>
              <div>
                <Label className="text-[10px] text-slate-500">Result release</Label>
                <Select value={controls.resultRelease} onValueChange={(value) => setControls({ ...controls, resultRelease: value as ControlsDraft['resultRelease'] })}>
                  <SelectTrigger className="h-8 rounded-none border-slate-300 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Automatic on submit</SelectItem>
                    <SelectItem value="manual">Manual release</SelectItem>
                    <SelectItem value="scheduled">Scheduled release</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {controls.resultRelease === 'scheduled' && (
                <div>
                  <Label className="text-[10px] text-slate-500">Release at</Label>
                  <Input
                    type="datetime-local"
                    value={controls.resultReleaseAt}
                    onChange={(event) => setControls({ ...controls, resultReleaseAt: event.target.value })}
                    className="h-8 rounded-none border-slate-300 text-xs"
                  />
                </div>
              )}
            </div>

            {/* actions */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <Button className="h-8 rounded-none gap-1 text-xs" onClick={() => void save()} disabled={busy}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {editingId === 'new' ? 'Create draft' : 'Save changes'}
              </Button>
              {editingId !== 'new' && (
                <Button
                  variant="outline"
                  className="h-8 rounded-none gap-1 text-xs"
                  onClick={() => setPreviewId(editingId)}
                  disabled={busy}
                >
                  <Eye className="h-3.5 w-3.5" /> Preview assembly
                </Button>
              )}
              <Button variant="outline" className="h-8 rounded-none text-xs" onClick={closeBuilder} disabled={busy}>
                Close
              </Button>
              {previewId && <div className="w-full"><PreviewPanel examId={previewId} /></div>}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
