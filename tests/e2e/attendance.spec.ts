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

test("tutor logs attendance without notes, completes notes, student activates and sees attendance without private notes", async ({
  page,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const prefix = `e2e-att-${suffix}`;
  const today = todayIso();
  const termStart = addDays(today, -20);
  const termEnd = today;
  const past1Date = addDays(today, -10);
  const past2Date = addDays(today, -9);
  const futureDate = addDays(today, 10);
  const preparedAt = new Date(`${addDays(termStart, -2)}T00:00:00.000Z`);

  const tutorName = `E2E Att Tutor ${suffix}`;
  const tutorEmail = `${prefix}-tutor@example.com`;
  const studentName = `E2E Att Student ${suffix}`;
  const studentEmail = `${prefix}-student@example.com`;
  const password = "password-12345";

  const year = await prisma.academicYear.create({
    data: {
      name: `${prefix}-year`,
      startDate: dbDate(addDays(today, -40)),
      endDate: dbDate(addDays(today, 40)),
      status: "ACTIVE",
      settings: {
        create: {
          sessionDefaultCapacity: 10,
          tutorMinSessionsPerMonth: 2,
          studentMinSessions: 2,
          attendanceRequiredPercentage: 80,
        },
      },
      terms: {
        create: {
          name: "E2E Term",
          startDate: dbDate(termStart),
          endDate: dbDate(termEnd),
        },
      },
      classes: { create: { name: "Default class" } },
    },
    include: { classes: true },
  });
  const classId = year.classes[0]?.id ?? "";

  const [past1, past2, future] = await Promise.all([
    prisma.session.create({
      data: {
        academicYearId: year.id,
        classId,
        date: dbDate(past1Date),
        startTime: "19:00",
        endTime: "21:00",
        capacity: 10,
        status: "PLANNED",
        createdAt: preparedAt,
      },
    }),
    prisma.session.create({
      data: {
        academicYearId: year.id,
        classId,
        date: dbDate(past2Date),
        startTime: "19:00",
        endTime: "21:00",
        capacity: 10,
        status: "PLANNED",
        createdAt: preparedAt,
      },
    }),
    prisma.session.create({
      data: {
        academicYearId: year.id,
        classId,
        date: dbDate(futureDate),
        startTime: "19:00",
        endTime: "21:00",
        capacity: 10,
        status: "PLANNED",
      },
    }),
  ]);

  let tutorProfileId = "";
  let studentProfileId = "";

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });

    async function createAccount(label: string, displayName: string, email: string, role: string) {
      const response = await page.request.post("/api/admin/users", {
        data: { displayName, email, password, roles: [role] },
      });
      expect(response.status()).toBe(201);
      const body = (await response.json()) as { user: { id: string } };
      return body.user;
    }

    const tutorUser = await createAccount("tutor", tutorName, tutorEmail, "TUTOR");
    const studentUser = await createAccount("student", studentName, studentEmail, "STUDENT");

    const tutorProfile = await prisma.tutorProfile.create({
      data: {
        userId: tutorUser.id,
        contactNumber: "555-0100",
        memberships: { create: { academicYearId: year.id, status: "ACTIVE" } },
      },
    });
    tutorProfileId = tutorProfile.id;

    const byMonth = new Map<string, string[]>();
    for (const date of [past1Date, past2Date, futureDate]) {
      const month = date.slice(0, 7);
      byMonth.set(month, [...(byMonth.get(month) ?? []), date]);
    }
    for (const [month, dates] of byMonth.entries()) {
      await prisma.tutorAvailabilitySubmission.create({
        data: {
          academicYearId: year.id,
          tutorProfileId: tutorProfile.id,
          month,
          status: "SUBMITTED",
          submittedAt: new Date(),
          availabilities: { create: dates.map((date) => ({ date: dbDate(date) })) },
        },
      });
    }

    const studentProfile = await prisma.studentProfile.create({
      data: {
        userId: studentUser.id,
        name: studentName,
        grade: "Form 2",
        school: "E2E School",
        englishLevel: "BASIC",
        enrolments: { create: { academicYearId: year.id, classId, status: "TRIAL" } },
      },
      include: { enrolments: true },
    });
    studentProfileId = studentProfile.id;
    const enrolmentId = studentProfile.enrolments[0]?.id ?? "";
    expect(enrolmentId).toBeTruthy();

    for (const session of [past1, past2, future]) {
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

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Tutor dashboard shows next upcoming session
    await login(page, tutorEmail, password);
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Next upcoming session" })).toBeVisible();
    await expect(page.getByText(studentName)).toBeVisible();
    await expect(page.getByRole("link", { name: "View session" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Log session" })).toBeVisible();

    // Past sessions list shows missing notes
    await page.getByRole("link", { name: "Past Sessions", exact: true }).click();
    await expect(page).toHaveURL(/\/tutor\/past-sessions$/);
    await expect(page.getByText("1 log needs notes").first()).toBeVisible();

    // Log first past session with attendance but blank notes
    await page.goto(`/tutor/sessions/${past1.id}`);
    await expect(page.getByText("No log yet")).toBeVisible();
    await page.getByRole("link", { name: "Log session" }).click();
    await expect(page).toHaveURL(new RegExp(`/tutor/sessions/${past1.id}/log`));
    await page.getByLabel(`${studentName}: present`).check();
    await page.getByRole("button", { name: "Save session log" }).click();
    await expect(
      page.getByText("Session log saved. Notes required for 1 student log."),
    ).toBeVisible();

    // Session detail reflects incomplete notes
    await page.getByRole("link", { name: "← Back to session" }).click();
    await expect(page).toHaveURL(new RegExp(`/tutor/sessions/${past1.id}$`));
    await expect(page.getByText("Present", { exact: true })).toBeVisible();
    await expect(page.getByText("Notes required", { exact: true })).toBeVisible();
    await expect(page.getByText("No notes have been saved for this student yet.")).toBeVisible();

    // Reopen and complete notes
    await page.getByRole("link", { name: "Open log form" }).click();
    await page.getByLabel(`${studentName}: What was covered?`).fill("Fractions");
    await page.getByLabel(`${studentName}: Student's progress/understanding`).fill("Good");
    await page.getByLabel(`${studentName}: Areas needing follow-up`).fill("Practice worksheet");
    await page.getByLabel(`${studentName}: Handover notes`).fill("Handover for next tutor");
    await page.getByRole("button", { name: "Save session log" }).click();
    await expect(page.getByText("Session log saved.")).toBeVisible();

    await page.goto(`/tutor/sessions/${past1.id}`);
    await expect(page.getByText("Notes complete", { exact: true })).toBeVisible();
    await expect(page.getByText("Fractions")).toBeVisible();
    await expect(page.getByText("Handover for next tutor")).toBeVisible();
    await expect(page.getByText("Previous logs for")).toBeVisible();

    // Log second past session (present) -> Trial becomes Active (2 confirmed attendances)
    await page.goto(`/tutor/sessions/${past2.id}/log`);
    await page.getByLabel(`${studentName}: present`).check();
    await page.getByLabel(`${studentName}: What was covered?`).fill("Algebra");
    await page.getByRole("button", { name: "Save session log" }).click();
    await expect(
      page.getByText(`Session log saved. Moved to Active: ${studentName}.`),
    ).toBeVisible();

    // Student view: attendance progress, upcoming session with tutor, no private notes
    await page.goto("/tutor/dashboard");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await login(page, studentEmail, password);
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect(page.locator("main").getByText(studentName)).toBeVisible();
    await expect(page.getByText(new RegExp(`Assigned tutor: ${tutorName}`))).toBeVisible();
    await expect(
      page.getByText(
        "100% attendance · 2 of 2 required attendances (2 eligible sessions, target 80%)",
      ),
    ).toBeVisible();
    await expect(page.getByText("Meets requirement")).toBeVisible();
    await expect(page.getByText("Fractions")).toHaveCount(0);
    await expect(page.getByText("Handover for next tutor")).toHaveCount(0);

    await page.getByRole("link", { name: "My Sessions", exact: true }).click();
    await expect(page).toHaveURL(/\/student\/sessions$/);
    await expect(page.getByText(new RegExp(tutorName)).first()).toBeVisible();
    await expect(page.getByText("Fractions")).toHaveCount(0);

    await page.getByRole("link", { name: "My Attendance", exact: true }).click();
    await expect(page).toHaveURL(/\/student\/attendance$/);
    await expect(page.getByText("E2E Term", { exact: true })).toBeVisible();
    await expect(page.getByText("2 of 2 sessions attended. Target is 80%.")).toBeVisible();
    await expect(page.getByText("On track")).toBeVisible();
    await expect(page.getByText("Present")).toHaveCount(2);
    await expect(page.getByText("Fractions")).toHaveCount(0);
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
    await prisma.studentProfile.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    void tutorProfileId;
    void studentProfileId;
  }
});

test("admin overrides tutor attendance, adds an admin note, and tutor cannot overwrite the override", async ({
  page,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const prefix = `e2e-ovr-${suffix}`;
  const today = todayIso();
  const sessionDate = addDays(today, -3);

  const tutorEmail = `${prefix}-tutor@example.com`;
  const studentName = `E2E Override Student ${suffix}`;
  const studentEmail = `${prefix}-student@example.com`;
  const password = "password-12345";

  const year = await prisma.academicYear.create({
    data: {
      name: `${prefix}-year`,
      startDate: dbDate(addDays(today, -20)),
      endDate: dbDate(addDays(today, 20)),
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
  const session = await prisma.session.create({
    data: {
      academicYearId: year.id,
      classId,
      date: dbDate(sessionDate),
      startTime: "19:00",
      endTime: "21:00",
      capacity: 10,
      status: "PLANNED",
    },
  });

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });

    async function createAccount(displayName: string, email: string, role: string) {
      const response = await page.request.post("/api/admin/users", {
        data: { displayName, email, password, roles: [role] },
      });
      expect(response.status()).toBe(201);
      return ((await response.json()) as { user: { id: string } }).user;
    }

    const tutorUser = await createAccount(`E2E Override Tutor ${suffix}`, tutorEmail, "TUTOR");
    const studentUser = await createAccount(studentName, studentEmail, "STUDENT");

    const tutorProfile = await prisma.tutorProfile.create({
      data: {
        userId: tutorUser.id,
        contactNumber: "555-0100",
        memberships: { create: { academicYearId: year.id, status: "ACTIVE" } },
        tutorAvailabilitySubmissions: {
          create: {
            academicYearId: year.id,
            month: sessionDate.slice(0, 7),
            status: "SUBMITTED",
            submittedAt: new Date(),
            availabilities: { create: { date: dbDate(sessionDate) } },
          },
        },
      },
    });
    const studentProfile = await prisma.studentProfile.create({
      data: {
        userId: studentUser.id,
        name: studentName,
        grade: "Form 2",
        school: "E2E School",
        englishLevel: "BASIC",
        enrolments: { create: { academicYearId: year.id, classId, status: "TRIAL" } },
      },
      include: { enrolments: true },
    });
    await prisma.sessionAssignment.create({
      data: {
        sessionId: session.id,
        tutorProfileId: tutorProfile.id,
        studentEnrolmentId: studentProfile.enrolments[0]?.id ?? "",
        status: "CONFIRMED",
        createdByUserId: adminUser.id,
      },
    });

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Tutor records present with notes
    await login(page, tutorEmail, password);
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await page.goto(`/tutor/sessions/${session.id}/log`);
    await page.getByLabel(`${studentName}: present`).check();
    await page.getByLabel(`${studentName}: What was covered?`).fill("Tutor note content");
    await page.getByRole("button", { name: "Save session log" }).click();
    await expect(page.getByText("Session log saved.")).toBeVisible();

    await page.goto("/tutor/dashboard");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Admin overrides attendance and adds an admin note
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await page.goto(`/admin/sessions/${session.id}`);
    await expect(page.getByRole("heading", { name: "Attendance & notes" })).toBeVisible();
    await expect(page.getByText("Present").first()).toBeVisible();
    await page.goto(`/admin/sessions?academicYearId=${year.id}`);
    const attendanceCard = page
      .locator("li")
      .filter({ has: page.locator(`a[href="/admin/sessions/${session.id}"]`) });
    await expect(attendanceCard.getByText("Present 1")).toBeVisible();

    await page.goto(`/admin/sessions/${session.id}`);
    await expect(page.getByText("Tutor note content")).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Mark absent (admin override)" }).click();
    await expect(page.getByText("Absent (admin override)")).toBeVisible();
    await expect(page.getByText(/admin override \(tutor cannot change\)/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Mark absent (admin override)" })).toHaveCount(0);

    await page.getByLabel("Add admin note").fill("Admin follow-up note");
    await page.getByRole("button", { name: "Add admin note" }).click();
    await expect(page.getByText("Admin note added.")).toBeVisible();
    await expect(page.getByText("Admin follow-up note")).toBeVisible();

    await page.goto(`/admin/sessions?academicYearId=${year.id}`);
    const updatedAttendanceCard = page
      .locator("li")
      .filter({ has: page.locator(`a[href="/admin/sessions/${session.id}"]`) });
    await expect(updatedAttendanceCard.getByText("Absent 1")).toBeVisible();

    await page.goto("/admin/dashboard");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Tutor sees the override, cannot change attendance, but can update notes
    await login(page, tutorEmail, password);
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await page.goto(`/tutor/sessions/${session.id}`);
    await expect(page.getByText("Absent (admin override)")).toBeVisible();
    await page.getByRole("link", { name: "Open log form" }).click();
    await expect(
      page.getByText("Admin marked this student absent (override). Attendance cannot be changed."),
    ).toBeVisible();
    await expect(page.getByLabel(`${studentName}: present`)).toBeDisabled();
    await page.getByLabel(`${studentName}: What was covered?`).fill("Updated after override");
    await page.getByRole("button", { name: "Save session log" }).click();
    await expect(page.getByText("Session log saved.")).toBeVisible();

    await page.goto(`/tutor/sessions/${session.id}`);
    await expect(page.getByText("Absent (admin override)")).toBeVisible();
    await expect(page.getByText("Updated after override")).toBeVisible();

    const attendance = await prisma.attendance.findFirstOrThrow({
      where: { sessionId: session.id },
    });
    expect(attendance).toMatchObject({
      status: "ABSENT",
      source: "ADMIN",
      isAdminOverride: true,
    });
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
    await prisma.studentProfile.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  }
});
