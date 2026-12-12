-- AlterTable
ALTER TABLE "ExamAttempt" ADD COLUMN     "accommodationApplied" JSONB,
ADD COLUMN     "integrityJson" TEXT,
ADD COLUMN     "responsesHash" TEXT;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "bankId" TEXT,
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "QuestionBank" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "family" TEXT NOT NULL,
    "subjectCode" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'active',
    "sourceType" TEXT NOT NULL DEFAULT 'original',
    "ownerId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionBank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestionRevision" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "changeKind" TEXT NOT NULL,
    "changeSummary" TEXT NOT NULL DEFAULT '',
    "actorId" TEXT NOT NULL DEFAULT 'system',
    "source" TEXT NOT NULL DEFAULT 'system',
    "snapshotJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamProfileRecord" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "family" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "subjectCode" TEXT,
    "examYear" INTEGER NOT NULL,
    "session" TEXT,
    "publishedAt" TIMESTAMP(3),
    "effectiveFrom" TIMESTAMP(3),
    "effectiveTo" TIMESTAMP(3),
    "supersedes" TEXT,
    "profileJson" JSONB NOT NULL,
    "checksum" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'seed',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamProfileRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamAuditEvent" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL DEFAULT 'system',
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "payloadJson" JSONB,
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateAccommodation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "profileFamily" TEXT,
    "kind" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "grantedById" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateAccommodation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuestionBank_code_key" ON "QuestionBank"("code");

-- CreateIndex
CREATE INDEX "QuestionBank_family_status_idx" ON "QuestionBank"("family", "status");

-- CreateIndex
CREATE INDEX "QuestionBank_status_subjectCode_idx" ON "QuestionBank"("status", "subjectCode");

-- CreateIndex
CREATE INDEX "QuestionRevision_questionId_createdAt_idx" ON "QuestionRevision"("questionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionRevision_questionId_revision_key" ON "QuestionRevision"("questionId", "revision");

-- CreateIndex
CREATE INDEX "ExamProfileRecord_family_status_idx" ON "ExamProfileRecord"("family", "status");

-- CreateIndex
CREATE INDEX "ExamProfileRecord_status_effectiveFrom_effectiveTo_idx" ON "ExamProfileRecord"("status", "effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE UNIQUE INDEX "ExamProfileRecord_code_version_key" ON "ExamProfileRecord"("code", "version");

-- CreateIndex
CREATE INDEX "ExamAuditEvent_entityType_entityId_createdAt_idx" ON "ExamAuditEvent"("entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX "ExamAuditEvent_actorId_createdAt_idx" ON "ExamAuditEvent"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "ExamAuditEvent_action_createdAt_idx" ON "ExamAuditEvent"("action", "createdAt");

-- CreateIndex
CREATE INDEX "CandidateAccommodation_userId_status_idx" ON "CandidateAccommodation"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateAccommodation_userId_profileFamily_kind_key" ON "CandidateAccommodation"("userId", "profileFamily", "kind");

-- CreateIndex
CREATE INDEX "Question_bankId_status_idx" ON "Question"("bankId", "status");

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "QuestionBank"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionRevision" ADD CONSTRAINT "QuestionRevision_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
