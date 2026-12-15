-- AlterTable
ALTER TABLE "ExamAttempt" ADD COLUMN     "resultFlagReason" TEXT,
ADD COLUMN     "resultFlaggedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "ExamAttempt_resultFlaggedAt_idx" ON "ExamAttempt"("resultFlaggedAt");
