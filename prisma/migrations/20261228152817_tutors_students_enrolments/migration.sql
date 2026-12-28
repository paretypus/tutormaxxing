-- CreateEnum
CREATE TYPE "EnglishLevel" AS ENUM ('BASIC', 'FUNCTIONAL_ENGLISH', 'EMI');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('TRIAL', 'ACTIVE', 'DISCONTINUED');

-- CreateTable
CREATE TABLE "tutor_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contactNumber" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tutor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "school" TEXT NOT NULL,
    "phone" TEXT,
    "englishLevel" "EnglishLevel" NOT NULL,
    "guardianName" TEXT,
    "guardianContact" TEXT,
    "depositStatus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_year_memberships" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "tutorProfileId" TEXT NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tutor_year_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_enrolments" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "studentProfileId" TEXT NOT NULL,
    "status" "StudentStatus" NOT NULL DEFAULT 'TRIAL',
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_enrolments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tutor_profiles_userId_key" ON "tutor_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_userId_key" ON "student_profiles"("userId");

-- CreateIndex
CREATE INDEX "tutor_year_memberships_tutorProfileId_idx" ON "tutor_year_memberships"("tutorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "tutor_year_memberships_academicYearId_tutorProfileId_key" ON "tutor_year_memberships"("academicYearId", "tutorProfileId");

-- CreateIndex
CREATE INDEX "student_enrolments_studentProfileId_idx" ON "student_enrolments"("studentProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrolments_academicYearId_studentProfileId_key" ON "student_enrolments"("academicYearId", "studentProfileId");

-- AddForeignKey
ALTER TABLE "tutor_profiles" ADD CONSTRAINT "tutor_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_year_memberships" ADD CONSTRAINT "tutor_year_memberships_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_year_memberships" ADD CONSTRAINT "tutor_year_memberships_tutorProfileId_fkey" FOREIGN KEY ("tutorProfileId") REFERENCES "tutor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrolments" ADD CONSTRAINT "student_enrolments_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrolments" ADD CONSTRAINT "student_enrolments_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate existing academic_year_memberships rows into tutor memberships / student enrolments
INSERT INTO "user_roles" ("userId", "roleId")
SELECT DISTINCT m."userId", r."id"
FROM "academic_year_memberships" m
JOIN "roles" r ON r."code" = m."membershipType"::text
ON CONFLICT DO NOTHING;

INSERT INTO "tutor_profiles" ("id", "userId", "contactNumber", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, m."userId", '', NOW(), NOW()
FROM "academic_year_memberships" m
WHERE m."membershipType" = 'TUTOR'
ON CONFLICT ("userId") DO NOTHING;

INSERT INTO "tutor_year_memberships" ("id", "academicYearId", "tutorProfileId", "status", "joinedAt", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, m."academicYearId", tp."id", m."status", m."joinedAt", NOW(), NOW()
FROM "academic_year_memberships" m
JOIN "tutor_profiles" tp ON tp."userId" = m."userId"
WHERE m."membershipType" = 'TUTOR'
ON CONFLICT ("academicYearId", "tutorProfileId") DO NOTHING;

INSERT INTO "student_profiles" ("id", "userId", "name", "grade", "school", "englishLevel", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, m."userId", u."displayName", '', '', 'BASIC', NOW(), NOW()
FROM "academic_year_memberships" m
JOIN "users" u ON u."id" = m."userId"
WHERE m."membershipType" = 'STUDENT'
ON CONFLICT ("userId") DO NOTHING;

INSERT INTO "student_enrolments" ("id", "academicYearId", "studentProfileId", "status", "enrolledAt", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, m."academicYearId", sp."id", 'TRIAL', m."joinedAt", NOW(), NOW()
FROM "academic_year_memberships" m
JOIN "student_profiles" sp ON sp."userId" = m."userId"
WHERE m."membershipType" = 'STUDENT'
ON CONFLICT ("academicYearId", "studentProfileId") DO NOTHING;

-- DropForeignKey
ALTER TABLE "academic_year_memberships" DROP CONSTRAINT "academic_year_memberships_academicYearId_fkey";

-- DropForeignKey
ALTER TABLE "academic_year_memberships" DROP CONSTRAINT "academic_year_memberships_userId_fkey";

-- DropTable
DROP TABLE "academic_year_memberships";

-- DropEnum
DROP TYPE "MembershipType";
