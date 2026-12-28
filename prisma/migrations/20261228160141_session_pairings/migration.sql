-- CreateEnum
CREATE TYPE "SessionAssignmentStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'REMOVED');

-- CreateEnum
CREATE TYPE "AssignmentHistoryAction" AS ENUM ('CONFIRMED', 'ASSIGNED', 'REMOVED');

-- CreateTable
CREATE TABLE "session_assignments" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "tutorProfileId" TEXT NOT NULL,
    "studentEnrolmentId" TEXT NOT NULL,
    "status" "SessionAssignmentStatus" NOT NULL DEFAULT 'DRAFT',
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_assignment_history" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "studentEnrolmentId" TEXT NOT NULL,
    "tutorProfileId" TEXT NOT NULL,
    "action" "AssignmentHistoryAction" NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_assignment_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "session_assignments_sessionId_status_idx" ON "session_assignments"("sessionId", "status");

-- CreateIndex
CREATE INDEX "session_assignments_tutorProfileId_idx" ON "session_assignments"("tutorProfileId");

-- CreateIndex
CREATE INDEX "session_assignments_studentEnrolmentId_idx" ON "session_assignments"("studentEnrolmentId");

-- CreateIndex
CREATE INDEX "session_assignment_history_sessionId_createdAt_idx" ON "session_assignment_history"("sessionId", "createdAt");

-- AddForeignKey
ALTER TABLE "session_assignments" ADD CONSTRAINT "session_assignments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_assignments" ADD CONSTRAINT "session_assignments_tutorProfileId_fkey" FOREIGN KEY ("tutorProfileId") REFERENCES "tutor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_assignments" ADD CONSTRAINT "session_assignments_studentEnrolmentId_fkey" FOREIGN KEY ("studentEnrolmentId") REFERENCES "student_enrolments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_assignments" ADD CONSTRAINT "session_assignments_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_assignment_history" ADD CONSTRAINT "session_assignment_history_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_assignment_history" ADD CONSTRAINT "session_assignment_history_studentEnrolmentId_fkey" FOREIGN KEY ("studentEnrolmentId") REFERENCES "student_enrolments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_assignment_history" ADD CONSTRAINT "session_assignment_history_tutorProfileId_fkey" FOREIGN KEY ("tutorProfileId") REFERENCES "tutor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_assignment_history" ADD CONSTRAINT "session_assignment_history_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enforce at most one active (DRAFT or CONFIRMED) assignment per student per session
CREATE UNIQUE INDEX "session_assignments_active_student_session_key"
  ON "session_assignments"("sessionId", "studentEnrolmentId")
  WHERE "status" IN ('DRAFT', 'CONFIRMED');
