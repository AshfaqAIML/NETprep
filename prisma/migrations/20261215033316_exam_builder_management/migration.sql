-- AlterTable
ALTER TABLE "ExamAttempt" ADD COLUMN     "allocationJson" TEXT,
ADD COLUMN     "examDefinitionId" TEXT;

-- CreateTable
CREATE TABLE "ExamDefinition" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "mode" TEXT NOT NULL,
    "baseProfileCode" TEXT NOT NULL,
    "baseProfileVersion" TEXT,
    "family" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "blueprintJson" TEXT NOT NULL,
    "snapshotJson" TEXT,
    "baseProfileChecksum" TEXT,
    "instructions" TEXT NOT NULL DEFAULT '[]',
    "visibility" TEXT NOT NULL DEFAULT 'public',
    "availabilityStart" TIMESTAMP(3),
    "availabilityEnd" TIMESTAMP(3),
    "registrationRequired" BOOLEAN NOT NULL DEFAULT false,
    "registrationStart" TIMESTAMP(3),
    "registrationEnd" TIMESTAMP(3),
    "attemptLimit" INTEGER,
    "resultRelease" TEXT NOT NULL DEFAULT 'auto',
    "resultReleaseAt" TIMESTAMP(3),
    "resultsReleasedAt" TIMESTAMP(3),
    "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    "totalMarks" INTEGER NOT NULL DEFAULT 0,
    "durationMinutes" INTEGER NOT NULL DEFAULT 0,
    "blueprintVersion" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT NOT NULL,
    "createdByEmail" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamRegistration" (
    "id" TEXT NOT NULL,
    "examDefinitionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExamDefinition_code_key" ON "ExamDefinition"("code");

-- CreateIndex
CREATE INDEX "ExamDefinition_status_availabilityStart_idx" ON "ExamDefinition"("status", "availabilityStart");

-- CreateIndex
CREATE INDEX "ExamDefinition_family_status_idx" ON "ExamDefinition"("family", "status");

-- CreateIndex
CREATE INDEX "ExamDefinition_mode_status_idx" ON "ExamDefinition"("mode", "status");

-- CreateIndex
CREATE INDEX "ExamRegistration_userId_idx" ON "ExamRegistration"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamRegistration_examDefinitionId_userId_key" ON "ExamRegistration"("examDefinitionId", "userId");

-- CreateIndex
CREATE INDEX "ExamAttempt_examDefinitionId_userId_idx" ON "ExamAttempt"("examDefinitionId", "userId");

-- AddForeignKey
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_examDefinitionId_fkey" FOREIGN KEY ("examDefinitionId") REFERENCES "ExamDefinition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamRegistration" ADD CONSTRAINT "ExamRegistration_examDefinitionId_fkey" FOREIGN KEY ("examDefinitionId") REFERENCES "ExamDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
