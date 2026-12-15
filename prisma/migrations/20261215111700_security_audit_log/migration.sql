-- CreateTable
CREATE TABLE "SecurityAuditLog" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "category" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "outcome" TEXT NOT NULL DEFAULT 'allowed',
    "severity" TEXT NOT NULL DEFAULT 'info',
    "actorId" TEXT NOT NULL DEFAULT 'anonymous',
    "actorRole" TEXT NOT NULL DEFAULT 'unauthenticated',
    "targetKind" TEXT,
    "targetId" TEXT,
    "ipHash" TEXT,
    "userAgent" TEXT,
    "metadata" JSONB,

    CONSTRAINT "SecurityAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SecurityAuditLog_createdAt_idx" ON "SecurityAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "SecurityAuditLog_actorId_createdAt_idx" ON "SecurityAuditLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "SecurityAuditLog_category_outcome_createdAt_idx" ON "SecurityAuditLog"("category", "outcome", "createdAt");
