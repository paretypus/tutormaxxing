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

function uniqueSuffix(): string {
  return randomUUID().slice(0, 8);
}

const defaultSettings = {
  sessionDefaultCapacity: 6,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("admin creates a year, configures settings and status, and adds a term", async ({ page }) => {
  const yearName = `e2e-year-${uniqueSuffix()}`;

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/academic-years");
    await page.getByLabel("Academic year name").fill(yearName);
    await page.getByLabel("Start date").fill("2026-09-01");
    await page.getByLabel("End date").fill("2027-06-30");
    await page.getByLabel("Default session capacity").fill("5");
    await page.getByLabel("Tutor minimum sessions per month").fill("3");
    await page.getByLabel("Student minimum sessions").fill("4");
    await page.getByLabel("Required attendance (%)").fill("85");
    await page.getByLabel("Class name").fill("Default class");
    await page.getByRole("button", { name: "Create academic year" }).click();

    await expect(page).toHaveURL(/\/admin\/academic-years\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { level: 1, name: yearName })).toBeVisible();
    await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible();
    await expect(page.getByLabel("Default session capacity").last()).toHaveValue("5");
    await expect(page.getByLabel("Required attendance (%)")).toHaveValue("85");

    const termForm = page.locator("form").filter({ hasText: "Add term" });
    await termForm.getByLabel("Term name").fill("Term 1");
    await termForm.getByLabel("Start date").fill("2026-09-01");
    await termForm.getByLabel("End date").fill("2026-12-31");
    await termForm.getByRole("button", { name: "Add term" }).click();
    await expect(page.getByText('Term "Term 1" added.')).toBeVisible();
    await expect(page.getByText("Term 1", { exact: true })).toBeVisible();

    const yearForm = page.locator("form").filter({ hasText: "Year details & settings" });
    await yearForm.getByLabel("Status").selectOption("ACTIVE");
    await yearForm.getByRole("button", { name: "Save academic year" }).click();
    await expect(page.getByText("Academic year updated.")).toBeVisible();
    await expect(page.getByText("Active", { exact: true }).first()).toBeVisible();
  } finally {
    await prisma.academicYear.deleteMany({ where: { name: yearName } });
  }
});

test("admin creates multiple sessions on the same date, edits one, and views calendar and list", async ({
  page,
}) => {
  const yearName = `e2e-year-sessions-${uniqueSuffix()}`;
  const year = await prisma.academicYear.create({
    data: {
      name: yearName,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2027-06-30T00:00:00.000Z"),
      status: "ACTIVE",
      settings: { create: defaultSettings },
      classes: { create: { name: "Default class" } },
      terms: {
        create: {
          name: "Term 1",
          startDate: new Date("2026-09-01T00:00:00.000Z"),
          endDate: new Date("2026-12-31T00:00:00.000Z"),
        },
      },
    },
  });

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto(`/admin/sessions/new?yearId=${year.id}`);
    await page.getByLabel("Date").fill("2026-10-04");
    await page.getByLabel("Start time").fill("19:00");
    await page.getByLabel("End time").fill("21:00");
    await expect(page.getByLabel("Capacity")).toHaveAttribute("placeholder", "Default: 6");
    await page.getByRole("button", { name: "Create session" }).click();

    await expect(page).toHaveURL(/\/admin\/sessions\/[0-9a-f-]+$/);
    await expect(page.getByText("7:00 PM – 9:00 PM")).toBeVisible();
    await expect(page.getByText("6 students")).toBeVisible();

    await page.getByLabel("Capacity").fill("8");
    await page.getByLabel("Status").selectOption("OPEN");
    await page.getByRole("button", { name: "Save session" }).click();
    await expect(page.getByText("Session updated.")).toBeVisible();
    await expect(page.getByText("8 students")).toBeVisible();

    await page.goto(`/admin/sessions/new?yearId=${year.id}`);
    await page.getByLabel("Date").fill("2026-10-04");
    await page.getByLabel("Start time").fill("17:00");
    await page.getByLabel("End time").fill("18:30");
    await page.getByLabel("Capacity").fill("3");
    await page.getByRole("button", { name: "Create session" }).click();
    await expect(page).toHaveURL(/\/admin\/sessions\/[0-9a-f-]+$/);
    await expect(page.getByText("5:00 PM – 6:30 PM")).toBeVisible();

    await page.goto(`/admin/sessions?academicYearId=${year.id}`);
    await expect(page.getByText("Sun, 4 Oct 2026")).toBeVisible();
    await expect(page.getByText("7:00 PM – 9:00 PM")).toBeVisible();
    await expect(page.getByText("5:00 PM – 6:30 PM")).toBeVisible();

    await page.goto(`/admin/sessions?view=calendar&month=2026-10&academicYearId=${year.id}`);
    await expect(page.getByRole("heading", { name: "October 2026" })).toBeVisible();
    await expect(page.getByRole("link", { name: "7:00 PM" })).toBeVisible();
    await expect(page.getByRole("link", { name: "5:00 PM" })).toBeVisible();
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
  }
});

test("admin enrols a student and the student sees only enrolled years", async ({ page }) => {
  const suffix = uniqueSuffix();
  const yearNameA = `e2e-year-member-${suffix}`;
  const yearNameB = `e2e-year-other-${suffix}`;
  const studentName = `E2E Student ${suffix}`;
  const studentEmail = `e2e-student-${suffix}@example.com`;
  const yearStart = new Date("2026-09-01T00:00:00.000Z");
  const yearEnd = new Date("2027-06-30T00:00:00.000Z");

  const [yearA, yearB] = await Promise.all([
    prisma.academicYear.create({
      data: {
        name: yearNameA,
        startDate: yearStart,
        endDate: yearEnd,
        status: "ACTIVE",
        settings: { create: defaultSettings },
        classes: { create: { name: "Default class" } },
      },
    }),
    prisma.academicYear.create({
      data: {
        name: yearNameB,
        startDate: yearStart,
        endDate: yearEnd,
        status: "ACTIVE",
        settings: { create: defaultSettings },
        classes: { create: { name: "Default class" } },
      },
    }),
  ]);

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/students/new");
    await page.getByLabel("Name", { exact: true }).fill(studentName);
    await page.getByLabel("Grade").fill("Form 2");
    await page.getByLabel("School").fill("Test School");
    await page.getByLabel("English level").selectOption("EMI");
    await page.getByLabel("Account setup").selectOption("new");
    await page.getByLabel("Login email (optional)").fill(studentEmail);
    await page.getByLabel("Login password (optional)").fill("student-password-1");
    await page.getByRole("button", { name: "Create student" }).click();

    await expect(page).toHaveURL(/\/admin\/students\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { level: 1, name: studentName })).toBeVisible();
    await expect(page.getByText(`Student login: ${studentEmail}`)).toBeVisible();

    const enrolForm = page.locator("form").filter({ hasText: "Enrol in academic year" });
    await enrolForm.getByLabel("Academic year").selectOption(yearA.id);
    await enrolForm.getByRole("button", { name: "Enrol student" }).click();
    await expect(page.getByText(`Enrolled in ${yearNameA} · Default class as Trial.`)).toBeVisible();
    await expect(page.getByText("Trial", { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await login(page, studentEmail, "student-password-1");
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await page.getByRole("link", { name: "My Academic Years" }).click();
    await expect(page).toHaveURL(/\/student\/academic-years$/);
    await expect(page.getByRole("heading", { name: yearNameA })).toBeVisible();
    await expect(page.getByText(yearNameB)).toHaveCount(0);
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: { in: [yearA.id, yearB.id] } } });
    await prisma.studentProfile.deleteMany({ where: { name: studentName } });
    await prisma.user.deleteMany({ where: { email: studentEmail } });
  }
});
