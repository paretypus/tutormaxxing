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

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("tutor saves draft, submits availability, requests a change; admin tracks submissions and outstanding", async ({
  page,
}) => {
  const suffix = uniqueSuffix();
  const yearName = `e2e-year-avail-${suffix}`;
  const tutorName = `E2E Avail Tutor ${suffix}`;
  const tutorEmail = `e2e-avail-${suffix}@example.com`;
  const tutorPassword = "tutor-password-1";

  const year = await prisma.academicYear.create({
    data: {
      name: yearName,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2027-06-30T00:00:00.000Z"),
      status: "ACTIVE",
      settings: {
        create: {
          sessionDefaultCapacity: 7,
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
  await prisma.session.createMany({
    data: [
      {
        academicYearId: year.id,
        classId,
        date: new Date("2026-10-01T00:00:00.000Z"),
        startTime: "17:00",
        endTime: "18:30",
        capacity: 7,
        status: "PLANNED",
      },
      {
        academicYearId: year.id,
        classId,
        date: new Date("2026-10-01T00:00:00.000Z"),
        startTime: "19:00",
        endTime: "21:00",
        capacity: 7,
        status: "PLANNED",
      },
      {
        academicYearId: year.id,
        classId,
        date: new Date("2026-10-08T00:00:00.000Z"),
        startTime: "19:00",
        endTime: "21:00",
        capacity: 7,
        status: "PLANNED",
      },
    ],
  });
  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/tutors/new");
    await page.getByLabel("Name", { exact: true }).fill(tutorName);
    await page.getByLabel("Email").fill(tutorEmail);
    await page.getByLabel("Temporary password").fill(tutorPassword);
    await page.getByLabel("Contact number").fill("555-0300");
    await page.getByRole("button", { name: "Create tutor" }).click();
    await expect(page).toHaveURL(/\/admin\/tutors\/[0-9a-f-]+$/);

    const membershipForm = page.locator("form").filter({ hasText: "Add to academic year" });
    await membershipForm.getByLabel("Academic year").selectOption(year.id);
    await membershipForm.getByRole("button", { name: "Add to year" }).click();
    await expect(page.getByText(`Added to ${yearName}.`)).toBeVisible();

    await page.goto(`/admin/availability?academicYearId=${year.id}&month=2026-10`);
    await expect(page.getByText("Tutor availability · October 2026")).toBeVisible();
    await expect(page.getByText(tutorName).first()).toBeVisible();
    await expect(page.getByText("Not submitted", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Marked dates · October 2026")).toBeVisible();
    await expect(page.getByText("Below minimum (2 short)")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await login(page, tutorEmail, tutorPassword);
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await page.getByRole("link", { name: "Availability", exact: true }).click();
    await expect(page).toHaveURL(/\/tutor\/availability/);
    await page.goto(`/tutor/availability?yearId=${year.id}&month=2026-10`);
    await expect(page.getByRole("heading", { level: 1, name: "Availability" })).toBeVisible();

    const firstCheckbox = page.getByRole("checkbox", {
      name: "Available for Thu, 1 Oct 2026",
    });
    const secondCheckbox = page.getByRole("checkbox", {
      name: "Available for Thu, 8 Oct 2026",
    });
    await expect(
      page.getByText(
        "2 sessions: 5:00 PM – 6:30 PM (Default class), 7:00 PM – 9:00 PM (Default class)",
      ),
    ).toBeVisible();

    await firstCheckbox.check();
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await expect(page.getByText("Draft saved (not submitted)")).toBeVisible();

    await secondCheckbox.check();
    await page.getByRole("button", { name: "Submit availability" }).click();
    await expect(page.getByText("Monthly minimum met.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Your availability for October 2026" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Request an availability change" }),
    ).toBeVisible();

    await page.getByLabel("Date", { exact: true }).selectOption("2026-10-01");
    await page.getByLabel("Requested change").selectOption("false");
    await page.getByLabel("Reason").fill("Exam clash");
    await page
      .getByLabel(/I confirm I have spoken with SHINE leads and obtained their agreement to cancel/)
      .check();
    await page.getByRole("button", { name: "Submit change request" }).click();
    await expect(page.getByText("Change request submitted for admin review.")).toBeVisible();
    await expect(page.getByText("Change requested: unavailable")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await page.goto(`/admin/availability?academicYearId=${year.id}&month=2026-10`);

    await expect(page.getByText(tutorName).first()).toBeVisible();
    await expect(page.getByText("Submitted", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Meets minimum")).toBeVisible();
    await expect(page.getByText("Pending availability change requests")).toBeVisible();
    await expect(page.getByText("Exam clash")).toBeVisible();
    await expect(page.getByText("Mark as unavailable").first()).toBeVisible();
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
    await prisma.tutorProfile.deleteMany({ where: { user: { email: tutorEmail } } });
    await prisma.user.deleteMany({ where: { email: tutorEmail } });
  }
});
