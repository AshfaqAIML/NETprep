'use client'

/**
 * Question-bank expansion pipeline UI (Prompt 13).
 *
 * Walks the controlled 13-step workflow: examination -> profile -> syllabus
 * unit (topic) -> question type -> difficulty -> count -> generate, then the
 * five stage gates, expert review, and single-candidate approval. There is
 * deliberately no bulk approve action anywhere in this surface.
 */

import * as React from 'react'
import {
  FlaskConical,
  Loader2,
  Plus,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Sparkles,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

const DIFFICULTY_CHOICES = ['easy', 'medium', 'hard', 'mixed'] as const
const MAX_COUNT = 40

interface CatalogData {
  templates: Array<{
    id: string
    strategy: string
    title: string
    description: string
    responseTypes: string[]
    minCount: number
    maxCount: number
    topics: Array<{
      family: string
      examName: string
      bankCode: string
      topicName: string
      subtopic: string
      syllabusUnit: string | null
      taxonomyId: string
    }>
  }>
  profiles: Array<{ code: string; family: string; subjectCode: string | null; examYear: number; version: string }>
  banks: Array<{ code: string; name: string; family: string; subjectCode: string | null }>
  maxBatchCount: number
}

interface BatchRow {
  id: string
  code: string
  examName: string
  bankCode: string
  templateId: string
  strategy: string
  responseType: string
  difficulty: string
  requestedCount: number
  generatedCount: number
  approvedCount: number
  rejectedCount: number
  failedCount: number
  status: string
  progress: number
  stage: string
  topicName: string | null
  requestedByEmail: string
  createdAt: string
}

interface CandidateRow {
  id: string
  ordinal: number
  status: string
  failStage: string | null
  lastError: string | null
  attempts: number
  difficulty: string
  schemaPassed: boolean
  solveAgreed: boolean
  verificationPassed: boolean
  similarityScore: number | null
  similarityFlagged: boolean
  reviewNotes: string
  reviewedByEmail: string | null
  questionId: string | null
  questionCode: string | null
  questionStatus: string | null
  question: {
    questionText: string
    optionA: string
    optionB: string
    optionC: string
    optionD: string
    responseType: string
    explanation: string
    presentationType: string
    codeSnippet: string | null
    marks: number | null
    tags: string
    sourceReference: string | null
  }
  evidenceSummary: Record<string, unknown>
}

export function ExpansionManager() {
  const [catalog, setCatalog] = React.useState<CatalogData | null>(null)
  const [batches, setBatches] = React.useState<BatchRow[]>([])
  const [report, setReport] = React.useState<any>(null)
  const [loading, setLoading] = React.useState(true)
  const [creating, setCreating] = React.useState(false)
  const [busyBatchId, setBusyBatchId] = React.useState<string | null>(null)
  const [openBatchId, setOpenBatchId] = React.useState<string | null>(null)
  const [candidates, setCandidates] = React.useState<CandidateRow[]>([])
  const [loadingDetail, setLoadingDetail] = React.useState(false)
  const [approveTarget, setApproveTarget] = React.useState<CandidateRow | null>(null)
  const [approveNotes, setApproveNotes] = React.useState('')
  const [approving, setApproving] = React.useState(false)

  // Form state (workflow steps 1-8)
  const [examFamily, setExamFamily] = React.useState<string>('')
  const [bankCode, setBankCode] = React.useState<string>('')
  const [profileCode, setProfileCode] = React.useState<string>('none')
  const [templateId, setTemplateId] = React.useState<string>('')
  const [responseType, setResponseType] = React.useState<string>('single')
  const [difficulty, setDifficulty] = React.useState<string>('medium')
  const [count, setCount] = React.useState<string>('6')
  const [inspiredByRef, setInspiredByRef] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [variantMode, setVariantMode] = React.useState(false)
  const [anchors, setAnchors] = React.useState<Array<{ questionCode: string; templateId: string; preview: string }>>([])
  const [anchorCode, setAnchorCode] = React.useState<string>('')

  const reload = React.useCallback(async () => {
    setLoading(true)
    try {
      const [cat, list, rep] = await Promise.all([
        api.expansionCatalog(),
        api.expansionBatches(),
        api.expansionReport().catch(() => null),
      ])
      setCatalog(cat)
      setBatches((list as { batches: BatchRow[] }).batches)
      setReport(rep)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void reload()
  }, [reload])

  // Derived option lists
  const families = React.useMemo(() => {
    if (!catalog) return []
    const set = new Set<string>()
    catalog.templates.forEach((t) => t.topics.forEach((topic) => set.add(topic.family)))
    return Array.from(set)
  }, [catalog])

  const banksForFamily = React.useMemo(() => {
    if (!catalog || !examFamily) return []
    const set = new Map<string, string>()
    catalog.templates.forEach((t) =>
      t.topics
        .filter((topic) => topic.family === examFamily)
        .forEach((topic) => set.set(topic.bankCode, topic.bankCode)),
    )
    return Array.from(set.keys())
  }, [catalog, examFamily])

  const templatesForBank = React.useMemo(() => {
    if (!catalog || !bankCode) return []
    return catalog.templates.filter((t) => t.topics.some((topic) => topic.bankCode === bankCode))
  }, [catalog, bankCode])

  const selectedTemplate = React.useMemo(
    () => templatesForBank.find((t) => t.id === templateId) ?? null,
    [templatesForBank, templateId],
  )

  const effectiveMax = selectedTemplate
    ? Math.min(selectedTemplate.maxCount, catalog?.maxBatchCount ?? MAX_COUNT)
    : MAX_COUNT

  // When bank changes: load anchors for variant mode
  React.useEffect(() => {
    if (!bankCode) return
    let cancelled = false
    api
      .expansionAnchors(bankCode)
      .then((res) => {
        if (!cancelled) setAnchors((res as { anchors: typeof anchors }).anchors)
      })
      .catch(() => {
        if (!cancelled) setAnchors([])
      })
    return () => {
      cancelled = true
    }
  }, [bankCode])

  const createBatch = async () => {
    if (!selectedTemplate || !examFamily || !bankCode) {
      toast.error('Pick an examination, bank and template first')
      return
    }
    const parsedCount = Number.parseInt(count, 10) || 0
    if (!Number.isFinite(parsedCount) || parsedCount < selectedTemplate.minCount || parsedCount > effectiveMax) {
      toast.error(`Count must be between ${selectedTemplate.minCount} and ${effectiveMax}`)
      return
    }
    const examName = selectedTemplate.topics.find((t) => t.bankCode === bankCode)?.examName
    if (!examName) {
      toast.error('This template does not serve the selected bank')
      return
    }
    setCreating(true)
    try {
      const result = (await api.expansionCreateBatch({
        examFamily,
        examName,
        profileCode: profileCode === 'none' ? null : profileCode,
        bankCode,
        templateId,
        responseType,
        difficulty,
        count: parsedCount,
        anchorQuestionCode: variantMode && anchorCode ? anchorCode : null,
        inspiredByRef: inspiredByRef.trim() || null,
        notes: notes.trim() || null,
      })) as { batch: BatchRow; remaining: number }
      toast.success(
        `Batch ${result.batch.code} created — first chunk staged; ${result.remaining} candidate(s) remaining`,
      )
      setVariantMode(false)
      setAnchorCode('')
      setInspiredByRef('')
      setNotes('')
      await reload()
      // Auto-drive the remaining chunks (asynchronous batch processing).
      let remaining = result.remaining
      let guard = 0
      while (remaining > 0 && guard < 20) {
        const next = (await api.expansionProcessBatch(result.batch.id)) as { remaining: number }
        remaining = next.remaining
        guard += 1
      }
      await reload()
      setOpenBatchId(result.batch.id)
      await openDetail(result.batch.id)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setCreating(false)
    }
  }

  const processBatch = async (batch: BatchRow) => {
    setBusyBatchId(batch.id)
    try {
      let remaining = 1
      let guard = 0
      while (remaining > 0 && guard < 20) {
        const next = (await api.expansionProcessBatch(batch.id)) as { remaining: number }
        remaining = next.remaining
        guard += 1
      }
      await reload()
      if (openBatchId === batch.id) await openDetail(batch.id)
      toast.success('Batch processing advanced')
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusyBatchId(null)
    }
  }

  const cancelBatch = async (batch: BatchRow) => {
    setBusyBatchId(batch.id)
    try {
      await api.expansionCancelBatch(batch.id)
      await reload()
      toast.success(`Batch ${batch.code} cancelled`)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusyBatchId(null)
    }
  }

  const openDetail = async (batchId: string) => {
    if (openBatchId === batchId) {
      setOpenBatchId(null)
      setCandidates([])
      return
    }
    setLoadingDetail(true)
    setOpenBatchId(batchId)
    try {
      const detail = (await api.expansionBatch(batchId)) as { candidates: CandidateRow[] }
      setCandidates(detail.candidates)
    } catch (error) {
      toast.error((error as Error).message)
      setOpenBatchId(null)
    } finally {
      setLoadingDetail(false)
    }
  }

  const retryCandidate = async (candidate: CandidateRow) => {
    try {
      await api.expansionRetryCandidate(candidate.id)
      toast.success(`Candidate #${candidate.ordinal} retried`)
      if (openBatchId) await openDetail(openBatchId)
      await reload()
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const rejectCandidate = async (candidate: CandidateRow) => {
    try {
      await api.expansionRejectCandidate(candidate.id, 'editorial rejection')
      toast.success(`Candidate #${candidate.ordinal} rejected`)
      if (openBatchId) await openDetail(openBatchId)
      await reload()
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const confirmApprove = async () => {
    if (!approveTarget) return
    setApproving(true)
    try {
      const result = (await api.expansionApproveCandidate(
        approveTarget.id,
        approveNotes.trim() || undefined,
      )) as { questionCode: string }
      toast.success(`Imported as ${result.questionCode} — now in the review queue`)
      setApproveTarget(null)
      setApproveNotes('')
      if (openBatchId) await openDetail(openBatchId)
      await reload()
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setApproving(false)
    }
  }

  if (loading || !catalog) {
    return (
      <div className="space-y-4">
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Report cards */}
      {report && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
          <ReportCard label="Batches" value={report.totals.batches} icon={FlaskConical} />
          <ReportCard label="Candidates" value={report.totals.generated} icon={Sparkles} />
          <ReportCard label="Pending review" value={report.totals.pendingReview} icon={AlertTriangle} />
          <ReportCard label="Approved" value={report.totals.approved} icon={CheckCircle2} />
          <ReportCard label="Rejected" value={report.totals.rejected} icon={XCircle} />
          <ReportCard label="Failed" value={report.totals.failed} icon={XCircle} />
          <ReportCard
            label="Duplicate rate"
            value={`${Math.round((report.failureRates.duplicateRate ?? 0) * 100)}%`}
            icon={Copy}
          />
          <ReportCard
            label="Verification failures"
            value={`${Math.round((report.failureRates.verificationFailureRate ?? 0) * 100)}%`}
            icon={ShieldCheck}
          />
        </div>
      )}

      {/* Create batch (steps 1-8) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4" /> New generation batch
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Examination → profile → syllabus unit → topic → question type → difficulty → count → generate.
            Candidates pass schema validation, independent solving, mechanical verification and similarity
            gates before human review; publishing always happens one candidate at a time.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div className="space-y-1.5">
            <Label>1. Examination</Label>
            <Select
              value={examFamily}
              onValueChange={(value) => {
                setExamFamily(value)
                setBankCode('')
                setTemplateId('')
                setVariantMode(false)
                setAnchorCode('')
              }}
            >
              <SelectTrigger><SelectValue placeholder="Select examination" /></SelectTrigger>
              <SelectContent>
                {families.map((family) => (
                  <SelectItem key={family} value={family}>
                    {family === 'UGC_NET' ? 'UGC NET' : 'GATE (CS & IT / DS & AI)'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>2. Examination profile</Label>
            <Select value={profileCode} onValueChange={setProfileCode}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No profile pinning</SelectItem>
                {catalog.profiles
                  .filter((profile) => !examFamily || profile.family === examFamily)
                  .map((profile) => (
                    <SelectItem key={`${profile.code}@${profile.version}`} value={profile.code}>
                      {profile.code} v{profile.version}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>3. Question bank</Label>
            <Select
              value={bankCode}
              onValueChange={(value) => {
                setBankCode(value)
                setTemplateId('')
                setResponseType('single')
              }}
            >
              <SelectTrigger><SelectValue placeholder="Select bank" /></SelectTrigger>
              <SelectContent>
                {banksForFamily.map((code) => (
                  <SelectItem key={code} value={code}>{code}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label>4. Syllabus topic / template</Label>
            <Select
              value={templateId}
              onValueChange={(value) => {
                setTemplateId(value)
                const template = templatesForBank.find((t) => t.id === value)
                if (template) {
                  setResponseType(template.responseTypes[0] ?? 'single')
                }
                setVariantMode(false)
                setAnchorCode('')
              }}
            >
              <SelectTrigger><SelectValue placeholder="Select generation template" /></SelectTrigger>
              <SelectContent>
                {templatesForBank.map((template) => {
                  const topic = template.topics.find((t) => t.bankCode === bankCode)
                  return (
                    <SelectItem key={template.id} value={template.id}>
                      {topic?.topicName ?? template.id} — {template.strategy} · {template.title}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
            {selectedTemplate && (
              <p className="text-xs text-muted-foreground">{selectedTemplate.description}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>5. Question type</Label>
            <Select value={responseType} onValueChange={setResponseType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(selectedTemplate?.responseTypes ?? ['single']).map((type) => (
                  <SelectItem key={type} value={type}>
                    {type === 'single' ? 'MCQ (single correct)' : 'NAT (numeric answer)'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>6. Target difficulty</Label>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {DIFFICULTY_CHOICES.map((choice) => (
                  <SelectItem key={choice} value={choice}>
                    {choice === 'mixed' ? 'mixed (easy → medium → hard ramp)' : choice}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>7. Number of questions</Label>
            <Input
              type="number"
              min={selectedTemplate?.minCount ?? 1}
              max={effectiveMax}
              value={count}
              onChange={(event) => setCount(event.target.value)}
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label>PYQ pattern inspiration (optional metadata)</Label>
            <Input
              placeholder="e.g. GATE 2024 DA Q12 — recorded as provenance only, never as content"
              value={inspiredByRef}
              onChange={(event) => setInspiredByRef(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>8. Generation mode</Label>
            <div className="flex items-center gap-2 pt-1.5">
              <Button
                type="button"
                size="sm"
                variant={variantMode ? 'default' : 'outline'}
                onClick={() => {
                  setVariantMode(!variantMode)
                  if (!variantMode && !anchorCode && anchors.length > 0) {
                    setAnchorCode(anchors[0]?.questionCode ?? '')
                  }
                }}
              >
                Similar-concept variants
              </Button>
              <span className="text-xs text-muted-foreground">
                {variantMode ? 'seeded from a published anchor' : 'fresh original questions'}
              </span>
            </div>
          </div>

          {variantMode && (
            <div className="space-y-1.5 md:col-span-2 xl:col-span-3">
              <Label>Anchor question ({anchors.length} published anchors with a matching template)</Label>
              <Select value={anchorCode} onValueChange={setAnchorCode}>
                <SelectTrigger><SelectValue placeholder="Select anchor" /></SelectTrigger>
                <SelectContent>
                  {anchors
                    .filter((anchor) => !templateId || anchor.templateId === templateId)
                    .map((anchor) => (
                      <SelectItem key={anchor.questionCode} value={anchor.questionCode}>
                        {anchor.questionCode} — {anchor.preview.slice(0, 70)}…
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5 md:col-span-2">
            <Label>Notes for reviewers</Label>
            <Textarea
              rows={2}
              placeholder="Why this batch exists, which reviewers should look at it…"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <div className="flex items-end">
            <Button
              className="w-full"
              onClick={createBatch}
              disabled={creating || !examFamily || !bankCode || !templateId}
            >
              {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              {creating ? 'Generating…' : 'Create batch'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Batches list */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4" /> Generation batches
            </span>
            <Button size="sm" variant="outline" onClick={() => void reload()}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" /> Refresh
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {batches.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No generation batches yet. Create one above to expand a question bank.
            </p>
          )}
          {batches.map((batch) => (
            <div key={batch.id} className="rounded-lg border">
              <div className="flex flex-wrap items-center gap-2 p-3">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void openDetail(batch.id)}
                  className="h-7 w-7 p-0"
                >
                  {openBatchId === batch.id ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </Button>
                <span className="font-mono text-sm font-semibold">{batch.code}</span>
                <Badge variant="outline">{batch.strategy}</Badge>
                <Badge variant="secondary">{batch.difficulty}</Badge>
                <Badge variant="secondary">{batch.responseType === 'numeric' ? 'NAT' : 'MCQ'}</Badge>
                <span className="text-xs text-muted-foreground">
                  {batch.examName} · {batch.bankCode} · {batch.topicName}
                </span>
                <div className="ml-auto flex items-center gap-2">
                  <StatusBadge status={batch.status} />
                  <span className="text-xs text-muted-foreground">
                    {batch.generatedCount}/{batch.requestedCount} staged
                  </span>
                </div>
              </div>
              <div className="px-3 pb-2">
                <Progress value={batch.progress} className="h-1.5" />
              </div>
              <div className="flex flex-wrap items-center gap-2 px-3 pb-3 text-xs">
                <span className="text-emerald-600">approved {batch.approvedCount}</span>
                <span className="text-amber-600">failed {batch.failedCount}</span>
                <span className="text-rose-600">rejected {batch.rejectedCount}</span>
                <span className="ml-auto flex gap-2">
                  {(batch.status === 'running' || batch.status === 'queued') && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyBatchId === batch.id}
                        onClick={() => void processBatch(batch)}
                      >
                        {busyBatchId === batch.id ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        ) : null}
                        Process remaining
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyBatchId === batch.id}
                        onClick={() => void cancelBatch(batch)}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                </span>
              </div>

              {openBatchId === batch.id && (
                <div className="border-t bg-muted/30 p-3">
                  {loadingDetail ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  ) : (
                    <CandidatesTable
                      candidates={candidates}
                      onApprove={(candidate) => setApproveTarget(candidate)}
                      onReject={(candidate) => void rejectCandidate(candidate)}
                      onRetry={(candidate) => void retryCandidate(candidate)}
                    />
                  )}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Single-candidate approval dialog (step 12-13) */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-background p-6 shadow-xl">
            <h3 className="mb-1 text-lg font-semibold">
              Approve candidate #{approveTarget.ordinal} — batch review
            </h3>
            <p className="mb-4 text-xs text-muted-foreground">
              The question will be imported as a draft with its verification evidence, mechanically
              re-verified, and submitted to the standard review queue. Publishing happens there —
              never in bulk.
            </p>
            <CandidatePreview candidate={approveTarget} />
            <div className="mt-4 space-y-2">
              <Label>Approval notes</Label>
              <Textarea
                rows={2}
                placeholder="What you checked before approving…"
                value={approveNotes}
                onChange={(event) => setApproveNotes(event.target.value)}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setApproveTarget(null)} disabled={approving}>
                Cancel
              </Button>
              <Button onClick={() => void confirmApprove()} disabled={approving}>
                {approving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Approve and send to review
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ReportCard({ label, value, icon: Icon }: { label: string; value: React.ReactNode; icon: React.ElementType }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const variant =
    status === 'staged'
      ? 'default'
      : status === 'running'
        ? 'secondary'
        : status === 'cancelled' || status === 'failed'
          ? 'destructive'
          : 'outline'
  return <Badge variant={variant}>{status}</Badge>
}

function GateChip({ ok, label, title }: { ok: boolean | null; label: string; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium',
        ok === true
          ? 'bg-emerald-100 text-emerald-700'
          : ok === false
            ? 'bg-rose-100 text-rose-700'
            : 'bg-muted text-muted-foreground',
      )}
    >
      {ok === true ? <CheckCircle2 className="h-3 w-3" /> : ok === false ? <XCircle className="h-3 w-3" /> : null}
      {label}
    </span>
  )
}

function CandidatesTable({
  candidates,
  onApprove,
  onReject,
  onRetry,
}: {
  candidates: CandidateRow[]
  onApprove: (candidate: CandidateRow) => void
  onReject: (candidate: CandidateRow) => void
  onRetry: (candidate: CandidateRow) => void
}) {
  return (
    <div className="space-y-2">
      {candidates.length === 0 && (
        <p className="py-4 text-center text-sm text-muted-foreground">No candidates recorded yet.</p>
      )}
      {candidates.map((candidate) => (
        <div key={candidate.id} className="rounded-lg border bg-background p-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-semibold">#{candidate.ordinal}</span>
            <Badge
              variant={
                candidate.status === 'staged'
                  ? 'default'
                  : candidate.status === 'approved'
                    ? 'secondary'
                    : candidate.status === 'rejected'
                      ? 'destructive'
                      : 'outline'
              }
            >
              {candidate.status}
            </Badge>
            {candidate.status === 'failed' && candidate.failStage && (
              <span className="text-rose-600">
                {candidate.failStage}: {candidate.lastError}
              </span>
            )}
            {candidate.similarityFlagged && (
              <span className="inline-flex items-center gap-1 text-amber-600">
                <AlertTriangle className="h-3 w-3" /> high similarity ({(candidate.similarityScore ?? 0).toFixed(2)})
              </span>
            )}
            {candidate.questionCode && (
              <span className="font-mono text-muted-foreground">
                {candidate.questionCode}
                {candidate.questionStatus ? ` · ${candidate.questionStatus}` : ''}
              </span>
            )}
            <div className="ml-auto flex gap-1.5">
              <GateChip ok={candidate.schemaPassed} label="schema" />
              <GateChip ok={candidate.solveAgreed} label="solve" />
              <GateChip ok={candidate.verificationPassed} label="verify" />
              <GateChip
                ok={candidate.similarityScore !== null && candidate.similarityScore < 0.7 ? true : null}
                label={`sim ${(candidate.similarityScore ?? 0).toFixed(2)}`}
              />
            </div>
          </div>
          <p className="mt-2 line-clamp-2 text-sm">{candidate.question.questionText}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {candidate.status === 'staged' && (
              <>
                <Button size="sm" onClick={() => onApprove(candidate)}>
                  Review &amp; approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => onReject(candidate)}>
                  Reject
                </Button>
              </>
            )}
            {candidate.status === 'failed' && (
              <>
                <Button size="sm" variant="outline" onClick={() => onRetry(candidate)}>
                  Retry (new seed)
                </Button>
                <Button size="sm" variant="outline" onClick={() => onReject(candidate)}>
                  Reject
                </Button>
              </>
            )}
            {candidate.status === 'approved' && (
              <span className="text-xs text-muted-foreground">
                approved by {candidate.reviewedByEmail}
                {candidate.reviewNotes ? ` — "${candidate.reviewNotes}"` : ''}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

function CandidatePreview({ candidate }: { candidate: CandidateRow }) {
  const q = candidate.question
  const options = [
    { key: 'A', text: q.optionA },
    { key: 'B', text: q.optionB },
    { key: 'C', text: q.optionC },
    { key: 'D', text: q.optionD },
  ]
  return (
    <div className="space-y-3 rounded-lg border p-4 text-sm">
      <p className="font-medium">{q.questionText}</p>
      {q.codeSnippet && (
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">{q.codeSnippet}</pre>
      )}
      {q.responseType === 'single' ? (
        <ul className="space-y-1">
          {options.map((option) => (
            <li key={option.key} className="flex gap-2">
              <span className="font-mono font-semibold">{option.key}.</span>
              <span>{option.text || '—'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">
          Numeric-answer question (NAT) — the candidate types a value.
        </p>
      )}
      <div className="rounded-md bg-muted/60 p-3 text-xs leading-relaxed">
        <span className="font-semibold">Explanation: </span>
        {q.explanation}
      </div>
      <p className="text-xs text-muted-foreground">
        {q.tags} {q.sourceReference ? `· ${q.sourceReference}` : ''}
      </p>
    </div>
  )
}
