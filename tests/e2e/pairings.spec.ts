import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@shine.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "shine-admin-dev-123";

const prisma = new PrismaClient();

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("admin pairs students with available tutors in draft, confirms, then edits confirmed pairings", async ({
  page,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const prefix = `e2e-pair-${suffix}`;
  const tutorAName = `E2E Tutor A ${suffix}`;
  const tutorBName = `E2E Tutor B ${suffix}`;
  const student1Name = `E2E Student One ${suffix}`;
  const student2Name = `E2E Student Two ${suffix}`;
  const student3Name = `E2E Student Three ${suffix}`;
  const sessionDate = new Date("2026-10-01T00:00:00.000Z");

  const year = await prisma.academicYear.create({
    data: {
      name: `${prefix}-year`,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2027-06-30T00:00:00.000Z"),
      status: "ACTIVE",
      settings: {
        create: {
          sessionDefaultCapacity: 2,
          tutorMinSessionsPerMonth: 2,
          studentMinSessions: 2,
          attendanceRequiredPercentage: 80,
        },
      },
      classes: { create: { name: "Default class" } },
    },
    include: { classes: true },
  });
  const classId = year.classes[0]?.id ?? "";
  const session = await prisma.session.create({
    data: {
      academicYearId: year.id,
      classId,
      date: sessionDate,
      startTime: "19:00",
      endTime: "21:00",
      capacity: 2,
      status: "PLANNED",
    },
  });

  async function createTutor(label: string, displayName: string) {
    return prisma.tutorProfile.create({
      data: {
        contactNumber: "555-0100",
        user: {
          create: {
            email: `${prefix}-${label}@example.com`,
            displayName,
            passwordHash: "not-used",
          },
        },
        memberships: { create: { academicYearId: year.id, status: "ACTIVE" } },
        tutorAvailabilitySubmissions: {
          create: {
            academicYearId: year.id,
            month: "2026-10",
            status: "SUBMITTED",
            submittedAt: new Date(),
            availabilities: { create: { date: sessionDate } },
          },
        },
      },
    });
  }

  async function createStudent(label: string) {
    const profile = await prisma.studentProfile.create({
      data: {
        name: label,
        grade: "Form 2",
        school: "Test School",
        englishLevel: "BASIC",
        enrolments: { create: { academicYearId: year.id, classId, status: "TRIAL" } },
      },
      include: { enrolments: true },
    });
    return profile;
  }

  try {
    await Promise.all([createTutor("a", tutorAName), createTutor("b", tutorBName)]);
    await Promise.all([
      createStudent(student1Name),
      createStudent(student2Name),
      createStudent(student3Name),
    ]);

    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto(`/admin/sessions?academicYearId=${year.id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Sessions" })).toBeVisible();
    await expect(page.getByText("Not started · 0 of 2 paired").first()).toBeVisible();

    await page.goto(`/admin/sessions/${session?.id}`);
    await expect(page.getByText("Not started · 0 of 2 paired")).toBeVisible();
    await page.getByRole("link", { name: "Manage pairings →" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/sessions/${session?.id}/pairings`));
    await expect(page.getByRole("heading", { name: "Pairing workspace" })).toBeVisible();
    await expect(page.getByText("0 of 2 capacity")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Not assigned" })).toBeVisible();
    await expect(
      page
        .getByRole("button", { name: new RegExp(tutorAName) })
        .filter({ hasNotText: "Paired with" }),
    ).toBeVisible();

    // Student-first draft assignment
    await page.getByRole("button", { name: new RegExp(student1Name) }).click();
    const studentDialog = page.getByRole("dialog", { name: `${student1Name} details` });
    await expect(studentDialog).toBeVisible();
    await studentDialog.getByRole("button", { name: new RegExp(tutorAName) }).click();
    await expect(page.getByText(/Autosaved/).first()).toBeVisible();
    await expect(studentDialog.getByText(`Paired with`)).toContainText(tutorAName);
    await studentDialog.getByRole("button", { name: "Close" }).click();

    // Tutor-first adding multiple students; capacity block on the third
    await page
      .getByRole("button", { name: new RegExp(tutorBName) })
      .filter({ hasNotText: "Paired with" })
      .click();
    const tutorDialog = page.getByRole("dialog", { name: `${tutorBName} details` });
    await tutorDialog.getByRole("button", { name: new RegExp(student2Name) }).click();
    await expect(page.getByText(/Autosaved/).first()).toBeVisible();
    await expect(page.getByText("2 of 2 capacity")).toBeVisible();
    await tutorDialog.getByRole("button", { name: new RegExp(student3Name) }).click();
    await expect(
      page.getByText(
        "Session capacity reached (2 of 2 students). Remove a student before adding another.",
      ),
    ).toBeVisible();
    await tutorDialog.getByRole("button", { name: "Close" }).click();

    await expect(
      page.getByText("Capacity reached — remove a student before adding another."),
    ).toBeVisible();
    await expect(page.getByText("1.00:1")).toBeVisible();

    // Confirm pairings with review summary including unassigned student
    await page.getByRole("button", { name: "Confirm pairings" }).click();
    const reviewDialog = page.getByRole("dialog", { name: "Review pairings" });
    await expect(reviewDialog).toBeVisible();
    await expect(
      reviewDialog.getByText("Capacity usage: 2 of 2 students (0 remaining)"),
    ).toBeVisible();
    await expect(reviewDialog.getByText(student3Name)).toBeVisible();
    await expect(reviewDialog.getByText(/Unassigned students \(1\)/)).toBeVisible();
    await reviewDialog.getByRole("button", { name: "Confirm pairings" }).click();

    await expect(page.getByText("Confirmed pairings", { exact: true })).toBeVisible();
    await expect(page.getByText("Pairings confirmed.")).toBeVisible();
    await expect(page.getByText(new RegExp(`confirmed: ${student1Name}`))).toBeVisible();

    // Confirmed-mode reassignment saves immediately and allows multiple students per tutor
    await page.getByRole("button", { name: new RegExp(student1Name) }).click();
    const confirmedStudentDialog = page.getByRole("dialog", {
      name: `${student1Name} details`,
    });
    await confirmedStudentDialog.getByRole("button", { name: new RegExp(tutorBName) }).click();
    await expect(page.getByText("Pairing updated.")).toBeVisible();
    await expect(confirmedStudentDialog.getByText("Paired with")).toContainText(tutorBName);
    await confirmedStudentDialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("2.00:1")).toBeVisible();

    // Capacity still blocks adding while full
    await page
      .getByRole("button", { name: new RegExp(tutorAName) })
      .filter({ hasNotText: "Paired with" })
      .click();
    const confirmedTutorDialog = page.getByRole("dialog", { name: `${tutorAName} details` });
    await confirmedTutorDialog.getByRole("button", { name: new RegExp(student3Name) }).click();
    await expect(
      page.getByText(
        "Session capacity reached (2 of 2 students). Remove a student before adding another.",
      ),
    ).toBeVisible();
    await confirmedTutorDialog.getByRole("button", { name: "Close" }).click();

    // Remove a pairing, then add the unassigned student
    await page
      .getByRole("button", { name: new RegExp(tutorBName) })
      .filter({ hasNotText: "Paired with" })
      .click();
    const removalDialog = page.getByRole("dialog", { name: `${tutorBName} details` });
    const student2Row = removalDialog.locator("li").filter({ hasText: student2Name });
    await student2Row.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("Pairing removed.")).toBeVisible();
    await removalDialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("1 of 2 capacity")).toBeVisible();

    await page
      .getByRole("button", { name: new RegExp(tutorAName) })
      .filter({ hasNotText: "Paired with" })
      .click();
    const addDialog = page.getByRole("dialog", { name: `${tutorAName} details` });
    await addDialog.getByRole("button", { name: new RegExp(student3Name) }).click();
    await expect(page.getByText("Pairing updated.")).toBeVisible();
    await addDialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("2 of 2 capacity")).toBeVisible();
    await expect(page.getByText(new RegExp(`${student3Name}`)).first()).toBeVisible();

    // Reload confirms persistence and history
    await page.reload();
    await expect(page.getByText("Confirmed pairings", { exact: true })).toBeVisible();
    await expect(page.getByText("2 of 2 capacity")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pairing history" })).toBeVisible();
    await expect(page.getByText(new RegExp(`${student3Name}`)).first()).toBeVisible();

    await page.goto(`/admin/sessions?academicYearId=${year.id}`);
    await expect(page.getByText("Confirmed · 2 of 2 paired").first()).toBeVisible();
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
    await prisma.studentProfile.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  }
});
