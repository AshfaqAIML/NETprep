-- CreateTable
CREATE TABLE "CbtJob" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "payloadJson" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "nextRunAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "lockedBy" TEXT,
    "lockedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CbtJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CbtJob_status_nextRunAt_idx" ON "CbtJob"("status", "nextRunAt");

-- CreateIndex
CREATE INDEX "CbtJob_type_status_idx" ON "CbtJob"("type", "status");

-- CreateIndex
CREATE INDEX "ExamAttempt_userId_status_startedAt_idx" ON "ExamAttempt"("userId", "status", "startedAt");
