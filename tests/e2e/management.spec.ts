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

test("admin creates, edits and filters a tutor, assigns a year, logs in as the tutor, and links an existing admin account", async ({
  page,
}) => {
  const suffix = uniqueSuffix();
  const yearName = `e2e-year-tutor-${suffix}`;
  const tutorName = `E2E Tutor ${suffix}`;
  const updatedName = `E2E Tutor Updated ${suffix}`;
  const tutorEmail = `e2e-tutor-mgmt-${suffix}@example.com`;
  const tutorPassword = "tutor-password-1";
  const year = await prisma.academicYear.create({
    data: {
      name: yearName,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2027-06-30T00:00:00.000Z"),
      status: "ACTIVE",
      settings: { create: defaultSettings },
      classes: { create: { name: "Default class" } },
    },
  });
  const adminUser = await prisma.user.findUniqueOrThrow({
    where: { email: ADMIN_EMAIL },
    include: { roles: { include: { role: true } } },
  });
  const adminHadTutorRole = adminUser.roles.some((link) => link.role.code === "TUTOR");
  const adminHadTutorProfile = await prisma.tutorProfile.findUnique({
    where: { userId: adminUser.id },
  });

  if (adminHadTutorProfile) {
    await prisma.tutorProfile.delete({ where: { id: adminHadTutorProfile.id } });
  }
  if (adminHadTutorRole) {
    await prisma.userRole.deleteMany({
      where: { userId: adminUser.id, role: { code: "TUTOR" } },
    });
  }

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/tutors/new");
    await page.getByLabel("Name", { exact: true }).fill(tutorName);
    await page.getByLabel("Email").fill(tutorEmail);
    await page.getByLabel("Temporary password").fill(tutorPassword);
    await page.getByLabel("Contact number").fill("555-0100");
    await page.getByRole("button", { name: "Create tutor" }).click();

    await expect(page).toHaveURL(/\/admin\/tutors\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { level: 1, name: tutorName })).toBeVisible();
    await expect(page.getByLabel("Contact number")).toHaveValue("555-0100");

    await page.getByLabel("Name", { exact: true }).fill(updatedName);
    await page.getByLabel("Contact number").fill("555-0199");
    await page.getByRole("button", { name: "Save tutor" }).click();
    await expect(page.getByText("Tutor profile updated.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: updatedName })).toBeVisible();

    const membershipForm = page.locator("form").filter({ hasText: "Add to academic year" });
    await membershipForm.getByLabel("Academic year").selectOption(year.id);
    await membershipForm.getByRole("button", { name: "Add to year" }).click();
    await expect(page.getByText(`Added to ${yearName}.`)).toBeVisible();
    await expect(page.getByRole("link", { name: yearName })).toBeVisible();

    await page.goto(`/admin/tutors?academicYearId=${year.id}&search=Updated`);
    await expect(page.getByRole("link", { name: updatedName })).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await login(page, tutorEmail, tutorPassword);
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/users");
    const adminRow = page.locator("li").filter({ hasText: ADMIN_EMAIL });
    await adminRow.getByLabel("Add role").selectOption("TUTOR");
    await adminRow.getByRole("button", { name: "Add role" }).click();
    await expect(adminRow.getByText(/Tutor/)).toBeVisible();

    await page.goto("/admin/tutors/new");
    await page.getByLabel("Account setup").selectOption("existing");
    await page.getByLabel("Existing account").selectOption(adminUser.id);
    await page.getByLabel("Contact number").fill("555-0000");
    await page.getByRole("button", { name: "Create tutor" }).click();

    await expect(page).toHaveURL(/\/admin\/tutors\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { level: 1, name: "SHINE Admin" })).toBeVisible();

    const linkedUser = await prisma.user.findUniqueOrThrow({
      where: { id: adminUser.id },
      include: { roles: { include: { role: true } } },
    });
    expect(linkedUser.roles.map((link) => link.role.code)).toContain("TUTOR");
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
    await prisma.tutorProfile.deleteMany({ where: { user: { email: tutorEmail } } });
    await prisma.tutorProfile.deleteMany({ where: { userId: adminUser.id } });
    await prisma.userRole.deleteMany({
      where: { userId: adminUser.id, role: { code: "TUTOR" } },
    });
    if (adminHadTutorProfile) {
      await prisma.tutorProfile.create({
        data: {
          userId: adminUser.id,
          contactNumber: adminHadTutorProfile.contactNumber,
        },
      });
    }
    if (adminHadTutorRole) {
      const tutorRole = await prisma.role.findUniqueOrThrow({ where: { code: "TUTOR" } });
      await prisma.userRole.create({
        data: { userId: adminUser.id, roleId: tutorRole.id },
      });
    }
    await prisma.user.deleteMany({ where: { email: tutorEmail } });
  }
});

test("admin creates a student without login, edits the profile, enrols, discontinues and filters students", async ({
  page,
}) => {
  const suffix = uniqueSuffix();
  const yearName = `e2e-year-student-${suffix}`;
  const studentName = `E2E Profile ${suffix}`;
  const year = await prisma.academicYear.create({
    data: {
      name: yearName,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2027-06-30T00:00:00.000Z"),
      status: "ACTIVE",
      settings: { create: defaultSettings },
      classes: { create: [{ name: "Default class" }, { name: "8PM Class" }] },
    },
    include: { classes: true },
  });
  const eveningClass = year.classes.find((academicClass) => academicClass.name === "8PM Class");

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto("/admin/students/new");
    await page.getByLabel("Name", { exact: true }).fill(studentName);
    await page.getByLabel("Grade").fill("Form 2");
    await page.getByLabel("School").fill("Kowloon School");
    await page.getByLabel("Phone (optional)").fill("555-0100");
    await page.getByLabel("English level").selectOption("EMI");
    await page.getByLabel("Guardian name (optional)").fill("Parent Wong");
    await page.getByLabel("Guardian contact (optional)").fill("555-0200");
    await page.getByLabel("Deposit status (optional)").fill("Paid");
    await page.getByRole("button", { name: "Create student" }).click();

    await expect(page).toHaveURL(/\/admin\/students\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { level: 1, name: studentName })).toBeVisible();
    await expect(page.getByText("No login account linked.")).toBeVisible();

    await page.getByLabel("Grade").fill("Form 3");
    await page.getByLabel("Phone (optional)").fill("");
    await page.getByRole("button", { name: "Save student" }).click();
    await expect(page.getByText("Student profile updated.")).toBeVisible();
    await expect(page.getByLabel("Grade")).toHaveValue("Form 3");

    const defaultClass = year.classes.find((academicClass) => academicClass.name === "Default class");
    const enrolForm = page.locator("form").filter({ hasText: "Enrol in academic year" });
    await enrolForm.getByLabel("Academic year").selectOption(year.id);
    await enrolForm.getByLabel("Class").selectOption(defaultClass?.id ?? "");
    await enrolForm.getByRole("button", { name: "Enrol student" }).click();
    await expect(page.getByText(`Enrolled in ${yearName} · Default class as Trial.`)).toBeVisible();
    await expect(page.getByText("Trial", { exact: true }).first()).toBeVisible();

    await page.goto(`/admin/students?academicYearId=${year.id}&search=E2E%20Profile`);
    const studentRow = page.locator("li").filter({ hasText: studentName });
    await studentRow.getByLabel("Change class").selectOption(eveningClass?.id ?? "");
    await studentRow.getByRole("button", { name: "Move class" }).click();
    await expect(studentRow.getByText("Moved to 8PM Class.")).toBeVisible();
    await expect(studentRow.getByText(`${yearName} 8PM Class Trial`)).toBeVisible();

    await page.goto(
      `/admin/students/${(await prisma.studentProfile.findFirstOrThrow({ where: { name: studentName } })).id}`,
    );
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Mark discontinued" }).click();
    await expect(page.getByText("Discontinued", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Mark discontinued" })).toHaveCount(0);

    await page.goto(
      `/admin/students?academicYearId=${year.id}&status=DISCONTINUED&grade=Form%203&englishLevel=EMI&search=E2E%20Profile`,
    );
    await expect(page.getByRole("link", { name: studentName })).toBeVisible();
  } finally {
    await prisma.academicYear.deleteMany({ where: { id: year.id } });
    await prisma.studentProfile.deleteMany({ where: { name: studentName } });
  }
});
