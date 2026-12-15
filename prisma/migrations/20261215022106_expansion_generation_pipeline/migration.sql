-- CreateTable
CREATE TABLE "GenerationBatch" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "examFamily" TEXT NOT NULL,
    "examName" TEXT NOT NULL,
    "profileCode" TEXT,
    "bankCode" TEXT NOT NULL,
    "syllabusUnit" TEXT,
    "topicName" TEXT,
    "subtopicName" TEXT,
    "templateId" TEXT NOT NULL,
    "strategy" TEXT NOT NULL,
    "responseType" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "requestedCount" INTEGER NOT NULL,
    "generatedCount" INTEGER NOT NULL DEFAULT 0,
    "approvedCount" INTEGER NOT NULL DEFAULT 0,
    "rejectedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "stage" TEXT NOT NULL DEFAULT 'queued',
    "anchorQuestionCode" TEXT,
    "inspiredByRef" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',
    "generatorVersion" TEXT NOT NULL DEFAULT '1',
    "requestedById" TEXT NOT NULL,
    "requestedByEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GenerationBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GenerationCandidate" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "seed" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "failStage" TEXT,
    "lastError" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "difficulty" TEXT NOT NULL DEFAULT 'medium',
    "payloadJson" JSONB,
    "evidenceJson" JSONB,
    "schemaPassed" BOOLEAN NOT NULL DEFAULT false,
    "solveAgreed" BOOLEAN NOT NULL DEFAULT false,
    "verificationPassed" BOOLEAN NOT NULL DEFAULT false,
    "similarityScore" DOUBLE PRECISION,
    "similarityFlagged" BOOLEAN NOT NULL DEFAULT false,
    "duplicateOfCode" TEXT,
    "reviewNotes" TEXT NOT NULL DEFAULT '',
    "reviewedById" TEXT,
    "reviewedByEmail" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "questionId" TEXT,
    "questionCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GenerationCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GenerationBatch_code_key" ON "GenerationBatch"("code");

-- CreateIndex
CREATE INDEX "GenerationBatch_status_createdAt_idx" ON "GenerationBatch"("status", "createdAt");

-- CreateIndex
CREATE INDEX "GenerationBatch_bankCode_createdAt_idx" ON "GenerationBatch"("bankCode", "createdAt");

-- CreateIndex
CREATE INDEX "GenerationCandidate_status_idx" ON "GenerationCandidate"("status");

-- CreateIndex
CREATE INDEX "GenerationCandidate_questionId_idx" ON "GenerationCandidate"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "GenerationCandidate_batchId_ordinal_key" ON "GenerationCandidate"("batchId", "ordinal");

-- AddForeignKey
ALTER TABLE "GenerationCandidate" ADD CONSTRAINT "GenerationCandidate_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "GenerationBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
