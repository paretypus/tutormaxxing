-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT');

-- CreateEnum
CREATE TYPE "AttendanceSource" AS ENUM ('TUTOR', 'ADMIN');

-- CreateTable
CREATE TABLE "attendance" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "studentEnrolmentId" TEXT NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "source" "AttendanceSource" NOT NULL,
    "markedByUserId" TEXT NOT NULL,
    "markedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isAdminOverride" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_audit_events" (
    "id" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "previousValue" TEXT,
    "newValue" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_session_notes" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "studentEnrolmentId" TEXT NOT NULL,
    "tutorProfileId" TEXT NOT NULL,
    "covered" TEXT,
    "progress" TEXT,
    "followUp" TEXT,
    "handover" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_session_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_session_notes" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "authorUserId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_session_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "attendance_studentEnrolmentId_idx" ON "attendance"("studentEnrolmentId");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_sessionId_studentEnrolmentId_key" ON "attendance"("sessionId", "studentEnrolmentId");

-- CreateIndex
CREATE INDEX "attendance_audit_events_attendanceId_idx" ON "attendance_audit_events"("attendanceId");

-- CreateIndex
CREATE INDEX "student_session_notes_studentEnrolmentId_idx" ON "student_session_notes"("studentEnrolmentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_session_notes_sessionId_studentEnrolmentId_tutorPro_key" ON "student_session_notes"("sessionId", "studentEnrolmentId", "tutorProfileId");

-- CreateIndex
CREATE INDEX "admin_session_notes_sessionId_idx" ON "admin_session_notes"("sessionId");

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_studentEnrolmentId_fkey" FOREIGN KEY ("studentEnrolmentId") REFERENCES "student_enrolments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_markedByUserId_fkey" FOREIGN KEY ("markedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_audit_events" ADD CONSTRAINT "attendance_audit_events_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "attendance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_audit_events" ADD CONSTRAINT "attendance_audit_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_session_notes" ADD CONSTRAINT "student_session_notes_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_session_notes" ADD CONSTRAINT "student_session_notes_studentEnrolmentId_fkey" FOREIGN KEY ("studentEnrolmentId") REFERENCES "student_enrolments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_session_notes" ADD CONSTRAINT "student_session_notes_tutorProfileId_fkey" FOREIGN KEY ("tutorProfileId") REFERENCES "tutor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_session_notes" ADD CONSTRAINT "admin_session_notes_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_session_notes" ADD CONSTRAINT "admin_session_notes_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
