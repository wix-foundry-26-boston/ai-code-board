import { test, expect } from "@playwright/test";

test.describe("Login Page", () => {
  test("should display login form", async ({ page }) => {
    await page.goto("/login");

    // Verify key elements are present
    await expect(page.getByText("Agent Foundry")).toBeVisible();
    await expect(page.getByPlaceholder("you@example.com")).toBeVisible();
    await expect(page.getByPlaceholder("••••••••")).toBeVisible();
    // Submit button should say "Sign In" by default
    await expect(
      page.locator("form").getByRole("button", { name: "Sign In" })
    ).toBeVisible();
  });

  test("login page screenshot", async ({ page }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveScreenshot("login-page.png", {
      fullPage: true,
    });
  });

  test("signup tab screenshot", async ({ page }) => {
    await page.goto("/login");
    await page.getByText("Sign Up").click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveScreenshot("signup-tab.png", {
      fullPage: true,
    });
  });

  test("should show error on invalid login", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("you@example.com").fill("test@test.com");
    await page.getByPlaceholder("••••••••").fill("wrongpass");
    await page.locator("form").getByRole("button", { name: /sign in/i }).click();

    // Wait for error message
    await page.waitForTimeout(2000);
    await expect(page).toHaveScreenshot("login-error.png", {
      fullPage: true,
    });
  });
});
