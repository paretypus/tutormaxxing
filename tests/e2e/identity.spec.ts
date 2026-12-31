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

function uniqueEmail(label: string): string {
  return `e2e-${label}-${randomUUID().slice(0, 8)}@example.com`;
}

async function cleanupUsers(emails: string[]) {
  if (emails.length === 0) {
    return;
  }
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("unauthenticated users are redirected to login", async ({ page }) => {
  await page.goto("/admin/dashboard");

  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fadmin%2Fdashboard/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("unauthenticated API requests are rejected with 401", async ({ request }) => {
  const response = await request.post("/api/admin/users", {
    data: {
      displayName: "Unauthorized",
      email: uniqueEmail("unauth"),
      password: "strong-password-1",
      roles: ["TUTOR"],
    },
  });

  expect(response.status()).toBe(401);
});

test("wrong password shows an error and stays on login", async ({ page }) => {
  await login(page, ADMIN_EMAIL, "wrong-password-123");

  await expect(page.locator("#login-error")).toContainText("Invalid email or password.");
  await expect(page).toHaveURL(/\/login/);
});

test("admin creates a tutor account; tutor can sign in but cannot access admin areas", async ({
  page,
}) => {
  const tutorEmail = uniqueEmail("tutor");

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Admin dashboard" })).toBeVisible();

    await page.goto("/admin/users");
    await page.getByLabel("Name").fill("E2E Tutor");
    await page.getByLabel("Email").fill(tutorEmail);
    await page.getByLabel("Temporary password").fill("tutor-password-1");
    await page.getByLabel("Tutor").check();
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByRole("status")).toContainText(`Account created for ${tutorEmail}.`);
    await expect(page.getByText(tutorEmail, { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await login(page, tutorEmail, "tutor-password-1");
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Tutor dashboard" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Switch role" })).toHaveCount(0);

    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);

    const apiResponse = await page.request.post("/api/admin/users", {
      data: {
        displayName: "Blocked by tutor",
        email: uniqueEmail("blocked"),
        password: "strong-password-1",
        roles: ["ADMIN"],
      },
    });
    expect(apiResponse.status()).toBe(403);

    const blockedEmail = (await apiResponse.json()) as unknown;
    expect(JSON.stringify(blockedEmail)).not.toContain("Blocked by tutor");
  } finally {
    await cleanupUsers([tutorEmail]);
  }
});

test("an account with Admin and Tutor roles can access both workflows", async ({ page }) => {
  const email = uniqueEmail("dual");

  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await page.goto("/admin/users");
    await page.getByLabel("Name").fill("Dual Role User");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Temporary password").fill("dual-password-1");
    await page.getByLabel("Admin").check();
    await page.getByLabel("Tutor").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("status")).toContainText(`Account created for ${email}.`);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await login(page, email, "dual-password-1");
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole("navigation", { name: "Switch role" })).toBeVisible();

    await page
      .getByRole("navigation", { name: "Switch role" })
      .getByRole("link", { name: "Tutor" })
      .click();
    await expect(page).toHaveURL(/\/tutor\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Tutor dashboard" })).toBeVisible();

    await page
      .getByRole("navigation", { name: "Switch role" })
      .getByRole("link", { name: "Admin" })
      .click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Admin dashboard" })).toBeVisible();
  } finally {
    await cleanupUsers([email]);
  }
});
