-- Tutor availability becomes per calendar date instead of per session
ALTER TABLE "tutor_availabilities" DROP CONSTRAINT "tutor_availabilities_sessionId_fkey";

ALTER TABLE "tutor_availabilities" ADD COLUMN "date" DATE;

UPDATE "tutor_availabilities" ta
SET "date" = s."date"
FROM "sessions" s
WHERE s."id" = ta."sessionId";

DELETE FROM "tutor_availabilities" a
USING "tutor_availabilities" b
WHERE a."submissionId" = b."submissionId"
  AND a."date" = b."date"
  AND a.ctid > b.ctid;

DELETE FROM "tutor_availabilities" WHERE "date" IS NULL;

ALTER TABLE "tutor_availabilities" ALTER COLUMN "date" SET NOT NULL;

DROP INDEX "tutor_availabilities_submissionId_sessionId_key";
DROP INDEX "tutor_availabilities_sessionId_idx";

ALTER TABLE "tutor_availabilities" DROP COLUMN "sessionId";

CREATE UNIQUE INDEX "tutor_availabilities_submissionId_date_key" ON "tutor_availabilities"("submissionId", "date");
CREATE INDEX "tutor_availabilities_date_idx" ON "tutor_availabilities"("date");

-- Availability change requests target a date and academic year rather than a session
ALTER TABLE "session_change_requests" DROP CONSTRAINT "session_change_requests_sessionId_fkey";

ALTER TABLE "session_change_requests" ALTER COLUMN "sessionId" DROP NOT NULL;
ALTER TABLE "session_change_requests" ADD COLUMN "academicYearId" TEXT;
ALTER TABLE "session_change_requests" ADD COLUMN "availabilityDate" DATE;

UPDATE "session_change_requests" scr
SET "availabilityDate" = s."date",
    "academicYearId" = s."academicYearId",
    "sessionId" = NULL
FROM "sessions" s
WHERE s."id" = scr."sessionId"
  AND scr."type" = 'AVAILABILITY_CHANGE';

ALTER TABLE "session_change_requests" ADD CONSTRAINT "session_change_requests_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "session_change_requests" ADD CONSTRAINT "session_change_requests_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "session_change_requests_academicYearId_idx" ON "session_change_requests"("academicYearId");
CREATE INDEX "session_change_requests_availabilityDate_idx" ON "session_change_requests"("availabilityDate");
