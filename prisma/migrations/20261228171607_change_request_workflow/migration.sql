-- CreateEnum
CREATE TYPE "RiskFlagStatus" AS ENUM ('OPEN', 'REVIEWED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "SessionChangeType" AS ENUM ('CANCELLED', 'RESCHEDULED');

-- AlterTable
ALTER TABLE "academic_year_settings" ADD COLUMN     "riskRepeatedCount" INTEGER,
ADD COLUMN     "riskRepeatedWindowDays" INTEGER,
ADD COLUMN     "riskShortNoticeHours" INTEGER;

-- AlterTable
ALTER TABLE "session_change_requests" ADD COLUMN     "adminNote" TEXT,
ADD COLUMN     "commitmentWarningTriggered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "leadAgreementConfirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "noticeMinutes" INTEGER,
ADD COLUMN     "originalSessionSnapshot" JSONB,
ADD COLUMN     "proposedDate" DATE,
ADD COLUMN     "proposedEndTime" TEXT,
ADD COLUMN     "proposedStartTime" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedByUserId" TEXT;

-- CreateTable
CREATE TABLE "session_change_risk_flags" (
    "id" TEXT NOT NULL,
    "changeRequestId" TEXT NOT NULL,
    "ruleCode" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'WARNING',
    "details" TEXT,
    "status" "RiskFlagStatus" NOT NULL DEFAULT 'OPEN',
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_change_risk_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_history" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "changeType" "SessionChangeType" NOT NULL,
    "beforeData" JSONB,
    "afterData" JSONB,
    "actorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "session_change_risk_flags_changeRequestId_idx" ON "session_change_risk_flags"("changeRequestId");

-- CreateIndex
CREATE INDEX "session_change_risk_flags_status_idx" ON "session_change_risk_flags"("status");

-- CreateIndex
CREATE INDEX "session_history_sessionId_idx" ON "session_history"("sessionId");

-- AddForeignKey
ALTER TABLE "session_change_requests" ADD CONSTRAINT "session_change_requests_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_change_risk_flags" ADD CONSTRAINT "session_change_risk_flags_changeRequestId_fkey" FOREIGN KEY ("changeRequestId") REFERENCES "session_change_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_change_risk_flags" ADD CONSTRAINT "session_change_risk_flags_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_history" ADD CONSTRAINT "session_history_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_history" ADD CONSTRAINT "session_history_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
