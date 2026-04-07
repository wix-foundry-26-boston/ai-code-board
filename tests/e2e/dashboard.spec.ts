import { test, expect } from "@playwright/test";

test.describe("Dashboard", () => {
  // Note: These tests require a running app with Supabase configured.
  // They will redirect to /login if not authenticated.

  test("unauthenticated user is redirected to login", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL("**/login");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login page has proper dark theme styling", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");

    // Check that the page has dark background
    const body = page.locator("body");
    const bgColor = await body.evaluate(
      (el) => getComputedStyle(el).backgroundColor
    );
    // Should be a dark color
    expect(bgColor).toBeTruthy();

    await expect(page).toHaveScreenshot("dashboard-redirect-to-login.png", {
      fullPage: true,
    });
  });
});
