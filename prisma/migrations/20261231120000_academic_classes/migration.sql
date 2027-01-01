-- CreateTable
CREATE TABLE "academic_classes" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "academic_classes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "academic_classes_academicYearId_name_key" ON "academic_classes"("academicYearId", "name");

-- CreateIndex
CREATE INDEX "academic_classes_academicYearId_idx" ON "academic_classes"("academicYearId");

-- AddForeignKey
ALTER TABLE "academic_classes" ADD CONSTRAINT "academic_classes_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill one Default class per existing academic year
INSERT INTO "academic_classes" ("id", "academicYearId", "name", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, y."id", 'Default class', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "academic_years" y;

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN "classId" TEXT;
ALTER TABLE "student_enrolments" ADD COLUMN "classId" TEXT;

UPDATE "sessions" s
SET "classId" = c."id"
FROM "academic_classes" c
WHERE c."academicYearId" = s."academicYearId"
  AND c."name" = 'Default class';

UPDATE "student_enrolments" e
SET "classId" = c."id"
FROM "academic_classes" c
WHERE c."academicYearId" = e."academicYearId"
  AND c."name" = 'Default class';

ALTER TABLE "sessions" ALTER COLUMN "classId" SET NOT NULL;
ALTER TABLE "student_enrolments" ALTER COLUMN "classId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "sessions_classId_idx" ON "sessions"("classId");

-- CreateIndex
CREATE INDEX "student_enrolments_classId_idx" ON "student_enrolments"("classId");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_classId_fkey" FOREIGN KEY ("classId") REFERENCES "academic_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrolments" ADD CONSTRAINT "student_enrolments_classId_fkey" FOREIGN KEY ("classId") REFERENCES "academic_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
