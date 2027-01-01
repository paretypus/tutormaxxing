import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@shine.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "shine-admin-dev-123";

const prisma = new PrismaClient();

function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function nextMonthDate(today: string, dayOfMonth: number): string {
  const [year, month] = today.split("-").map(Number);
  return new Date(Date.UTC(year ?? 2027, month ?? 1, dayOfMonth)).toISOString().slice(0, 10);
}

function dbDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("tutor requests availability change/cancellation from Availability; admin approves one and rejects another", async ({
  page,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const prefix = `e2e-cr-${suffix}`;
  const today = todayIso();
  const d1 = nextMonthDate(today, 10);
  const d2 = nextMonthDate(today, 11);
  const month = d1.slice(0, 7);
  const tutorName = `E2E CR Tutor ${suffix}`;
  const tutorEmail = `${prefix}-tutor@example.com`;
  const studentName = `E2E CR Student ${suffix}`;
  const password = "password-12345";

  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });

  const tutorResponse = await page.request.post("/api/admin/users", {
    data: { displayName: tutorName, email: tutorEmail, password, roles: ["TUTOR"] },
  });
  expect(tutorResponse.status()).toBe(201);
  const tutorUser = ((await tutorResponse.json()) as { user: { id: string } }).user;

  const year = await prisma.academicYear.create({
    data: {
      name: `${prefix}-year`,
      startDate: dbDate(addDays(today, -10)),
      endDate: dbDate(addDays(nextMonthDate(today, 20), 30)),
      status: "ACTIVE",
      settings: {
        create: {
          sessionDefaultCapacity: 10,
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

  const [sessionA, sessionB] = await Promise.all([
    prisma.session.create({
      data: {
        academicYearId: year.id,
        classId,
        date: dbDate(d1),
        startTime: "19:00",
        endTime: "21:00",
        capacity: 10,
        status: "PLANNED",
      },
    }),
    prisma.session.create({
      data: {
        academicYearId: year.id,
        classId,
        date: dbDate(d2),
        startTime: "19:00",
        endTime: "21:00",
        capacity: 10,
        status: "PLANNED",
      },
    }),
  ]);

  try {
    const tutorProfile = await prisma.tutorProfile.create({
      data: {
        userId: tutorUser.id,
        contactNumber: "555-0100",
        memberships: { create: { academicYearId: year.id, status: "ACTIVE" } },
        tutorAvailabilitySubmissions: {
          create: {
            academicYearId: year.id,
            month,
            status: "SUBMITTED",
            submittedAt: new Date(),
            availabilities: { create: [{ date: dbDate(d1) }, { date: dbDate(d2) }] },
          },
        },
      },
    });
    const studentProfile = await prisma.studentProfile.create({
      data: {
        name: studentName,
        grade: "Form 2",
        school: "E2E School",
        englishLevel: "BASIC",
        enrolments: { create: { academicYearId: year.id, classId, status: "TRIAL" } },
      },
      include: { enrolments: true },
    });
    const enrolmentId = studentProfile.enrolments[0]?.id ?? "";
    for (const session of [sessionA, sessionB]) {
      await prisma.sessionAssignment.create({
        data: {
          sessionId: session.id,
          tutorProfileId: tutorProfile.id,
          studentEnrolmentId: enrolmentId,
          status: "CONFIRMED",
          createdByUserId: adminUser.id,
        },
      });
    }

    await page.goto("/admin/dashboard");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await login(page, tutorEmail, password);
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await page.goto(`/tutor/availability?yearId=${year.id}&month=${month}`);
    await expect(
      page.getByRole("heading", { name: "Request an availability change" }),
    ).toBeVisible();

    // Request cancellation: warning appears, lead confirmation mandatory
    await page.getByLabel("Date", { exact: true }).selectOption(d1);
    await expect(
      page.getByText(/Warning: marking .* unavailable would leave you with 1 available day/),
    ).toBeVisible();
    await page.getByLabel("Reason").fill("Family emergency");
    await page.getByRole("button", { name: "Submit change request" }).click();
    await expect(
      page.getByText(
        "You must confirm you have spoken with SHINE leads and obtained their agreement",
      ),
    ).toBeVisible();

    await page
      .getByLabel(/I confirm I have spoken with SHINE leads and obtained their agreement to cancel/)
      .check();
    await page.getByRole("button", { name: "Submit change request" }).click();
    await expect(page.getByText("Change request submitted for admin review.")).toBeVisible();
    await expect(page.getByText("Change requested: unavailable").first()).toBeVisible();

    // Request cancellation for second date (will be rejected)
    await page.getByLabel("Date", { exact: true }).selectOption(d2);
    await page.getByLabel("Reason").fill("Another clash");
    await page
      .getByLabel(/I confirm I have spoken with SHINE leads and obtained their agreement to cancel/)
      .check();
    await page.getByRole("button", { name: "Submit change request" }).click();
    await expect(page.getByText("Change request submitted for admin review.")).toBeVisible();

    await page.goto("/tutor/change-requests");
    await expect(page.getByText("Family emergency")).toBeVisible();
    await expect(page.getByText("Another clash")).toBeVisible();
    await expect(page.getByText("Availability change").first()).toBeVisible();
    await expect(page.getByText("Below minimum warning").first()).toBeVisible();
    await expect(page.getByText("Pending review (2)")).toBeVisible();

    await page.goto("/tutor/dashboard");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Admin review queue
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await page.goto("/admin/change-requests");
    await expect(page.getByRole("heading", { level: 1, name: "Change Requests" })).toBeVisible();
    await expect(page.getByText("Family emergency")).toBeVisible();
    const firstCard = page.locator("li").filter({ hasText: "Family emergency" }).first();
    await expect(firstCard.getByText("Availability change").first()).toBeVisible();
    await expect(firstCard.getByText("Below monthly minimum warning")).toBeVisible();
    await expect(firstCard.getByText("Lead agreement confirmed")).toBeVisible();
    await expect(firstCard.getByText("Mark as unavailable")).toBeVisible();

    // Reject second request -> sessionB assignment and availability unchanged
    const secondCard = page.locator("li").filter({ hasText: "Another clash" }).first();
    await secondCard.getByLabel("Admin note (optional)").fill("Keep availability");
    page.once("dialog", (dialog) => dialog.accept());
    await secondCard.getByRole("button", { name: "Reject request" }).click();
    await expect(
      page
        .locator("li")
        .filter({ hasText: "Another clash" })
        .first()
        .getByText("Rejected", { exact: true }),
    ).toBeVisible();

    // Approve first request -> removes assignment on that date and marks availability unavailable
    await page
      .locator("li")
      .filter({ hasText: "Family emergency" })
      .first()
      .getByLabel("Admin note (optional)")
      .fill("Covered by lead");
    page.once("dialog", (dialog) => dialog.accept());
    await page
      .locator("li")
      .filter({ hasText: "Family emergency" })
      .first()
      .getByRole("button", { name: "Approve request" })
      .click();
    await expect(
      page
        .locator("li")
        .filter({ hasText: "Family emergency" })
        .first()
        .getByText("Approved", { exact: true }),
    ).toBeVisible();

    const assignmentA = await prisma.sessionAssignment.findFirst({
      where: {
        sessionId: sessionA.id,
        tutorProfileId: tutorProfile.id,
        studentEnrolmentId: enrolmentId,
      },
    });
    expect(assignmentA?.status).toBe("REMOVED");
    expect(
      await prisma.sessionAssignmentHistory.count({
        where: { sessionId: sessionA.id, action: "REMOVED", actorUserId: adminUser.id },
      }),
    ).toBe(1);
    expect((await prisma.session.findUniqueOrThrow({ where: { id: sessionA.id } })).status).toBe(
      "PLANNED",
    );

    const assignmentB = await prisma.sessionAssignment.findFirst({
      where: {
        sessionId: sessionB.id,
        tutorProfileId: tutorProfile.id,
        studentEnrolmentId: enrolmentId,
      },
    });
    expect(assignmentB?.status).toBe("CONFIRMED");
    expect((await prisma.session.findUniqueOrThrow({ where: { id: sessionB.id } })).status).toBe(
      "PLANNED",
    );

    const availabilityRows = await prisma.tutorAvailability.findMany({
      where: {
        submission: { tutorProfileId: tutorProfile.id, month },
      },
      orderBy: { date: "asc" },
    });
    expect(
      availabilityRows.map((row) => [row.date.toISOString().slice(0, 10), row.available]),
    ).toEqual([
      [d1, false],
      [d2, true],
    ]);

    const requests = await prisma.sessionChangeRequest.findMany({
      where: { requestedByUserId: tutorUser.id },
      orderBy: { createdAt: "desc" },
    });
    const approvedRequest = requests.find((request) => request.reason === "Family emergency");
    expect(approvedRequest).toMatchObject({
      type: "AVAILABILITY_CHANGE",
      status: "APPROVED",
      requestedAvailability: false,
      leadAgreementConfirmed: true,
      commitmentWarningTriggered: true,
      adminNote: "Covered by lead",
    });
    expect(approvedRequest?.reviewedByUserId).toBe(adminUser.id);
    const rejectedRequest = requests.find((request) => request.reason === "Another clash");
    expect(rejectedRequest).toMatchObject({
      type: "AVAILABILITY_CHANGE",
      status: "REJECTED",
      requestedAvailability: false,
      leadAgreementConfirmed: true,
      commitmentWarningTriggered: true,
      adminNote: "Keep availability",
    });

    // Tutor no longer sees the removed session in upcoming sessions
    await page.goto("/admin/dashboard");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await login(page, tutorEmail, password);
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await page.goto("/tutor/sessions");
    await expect(page.locator(`a[href="/tutor/sessions/${sessionB.id}"]`).first()).toBeVisible();
    await expect(page.locator(`a[href="/tutor/sessions/${sessionA.id}"]`)).toHaveCount(0);
    await page.goto("/tutor/change-requests");
    await expect(page.getByText("Family emergency")).toBeVisible();
    await expect(page.getByText("Approved", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Rejected", { exact: true }).first()).toBeVisible();
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
    await prisma.studentProfile.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  }
});
