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

test("admin bulk-creates Thursday sessions with two time slots using live preview", async ({
  page,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const year = await prisma.academicYear.create({
    data: {
      name: `e2e-year-bulk-${suffix}`,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2027-06-30T00:00:00.000Z"),
      status: "ACTIVE",
      settings: {
        create: {
          sessionDefaultCapacity: 6,
          tutorMinSessionsPerMonth: 2,
          studentMinSessions: 2,
          attendanceRequiredPercentage: 80,
        },
      },
      classes: { create: { name: "Default class" } },
    },
  });

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto(`/admin/sessions/bulk?yearId=${year.id}`);
    await expect(page.getByRole("heading", { name: "Create multiple sessions" })).toBeVisible();
    await expect(page.getByLabel("Academic year")).toHaveValue(year.id);

    await page.getByLabel("Start date").fill("2026-10-01");
    await page.getByLabel("End date").fill("2026-10-31");
    await page.getByLabel("Thu", { exact: true }).check();
    await page.getByLabel("Slot 1 start time").fill("17:00");
    await page.getByLabel("Slot 1 end time").fill("18:30");
    await page.getByRole("button", { name: "Add time slot" }).click();
    await page.getByLabel("Slot 2 start time").fill("19:00");
    await page.getByLabel("Slot 2 end time").fill("21:00");

    await expect(page.getByText("Preview: 10 sessions across 5 days")).toBeVisible();

    await page.getByRole("button", { name: "Create sessions" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/sessions\\?academicYearId=${year.id}`));

    await expect(page.getByText("Thu, 1 Oct 2026")).toBeVisible();
    await expect(page.getByText("Thu, 29 Oct 2026")).toBeVisible();
    await expect(page.getByText("5:00 PM – 6:30 PM")).toHaveCount(5);
    await expect(page.getByText("7:00 PM – 9:00 PM")).toHaveCount(5);
    await expect(page.getByText("Not started · 0 of 6 paired")).toHaveCount(10);
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
  }
});
