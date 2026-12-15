-- CreateTable
CREATE TABLE "QuestionDefectReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "questionCode" TEXT,
    "attemptId" TEXT,
    "profileCode" TEXT,
    "category" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "questionText" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'open',
    "resolution" TEXT,
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionDefectReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuestionDefectReport_status_createdAt_idx" ON "QuestionDefectReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "QuestionDefectReport_questionId_idx" ON "QuestionDefectReport"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionDefectReport_userId_questionId_attemptId_key" ON "QuestionDefectReport"("userId", "questionId", "attemptId");
