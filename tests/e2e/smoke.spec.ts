import { expect, test } from "@playwright/test";

test("home page renders the SHINE Tutoring welcome", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("SHINE Tutoring");
  await expect(page.getByRole("heading", { level: 1, name: "SHINE Tutoring" })).toBeVisible();
  await expect(page.getByText("Coordi", { exact: false })).toBeVisible();
});

test("health endpoint reports status and business timezone", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({
    status: "ok",
    timezone: "Asia/Hong_Kong",
  });
});
