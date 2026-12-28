-- CreateEnum
CREATE TYPE "AvailabilitySubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "ChangeRequestType" AS ENUM ('AVAILABILITY_CHANGE', 'RESCHEDULE', 'CANCELLATION');

-- CreateEnum
CREATE TYPE "ChangeRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "tutor_availability_submissions" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "tutorProfileId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "status" "AvailabilitySubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tutor_availability_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_availabilities" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tutor_availabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_change_requests" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "requestedByUserId" TEXT NOT NULL,
    "type" "ChangeRequestType" NOT NULL,
    "status" "ChangeRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAvailability" BOOLEAN,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tutor_availability_submissions_tutorProfileId_idx" ON "tutor_availability_submissions"("tutorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "tutor_availability_submissions_academicYearId_tutorProfileI_key" ON "tutor_availability_submissions"("academicYearId", "tutorProfileId", "month");

-- CreateIndex
CREATE INDEX "tutor_availabilities_sessionId_idx" ON "tutor_availabilities"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "tutor_availabilities_submissionId_sessionId_key" ON "tutor_availabilities"("submissionId", "sessionId");

-- CreateIndex
CREATE INDEX "session_change_requests_sessionId_idx" ON "session_change_requests"("sessionId");

-- CreateIndex
CREATE INDEX "session_change_requests_requestedByUserId_idx" ON "session_change_requests"("requestedByUserId");

-- CreateIndex
CREATE INDEX "session_change_requests_status_idx" ON "session_change_requests"("status");

-- AddForeignKey
ALTER TABLE "tutor_availability_submissions" ADD CONSTRAINT "tutor_availability_submissions_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_availability_submissions" ADD CONSTRAINT "tutor_availability_submissions_tutorProfileId_fkey" FOREIGN KEY ("tutorProfileId") REFERENCES "tutor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_availabilities" ADD CONSTRAINT "tutor_availabilities_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "tutor_availability_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_availabilities" ADD CONSTRAINT "tutor_availabilities_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_change_requests" ADD CONSTRAINT "session_change_requests_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_change_requests" ADD CONSTRAINT "session_change_requests_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
