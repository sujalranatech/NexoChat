import { test, expect } from "@playwright/test";

test("Google sign-in recovers gracefully when a browser script replaces the popup API", async ({ page, context }) => {
  await page.addInitScript(() => {
    window.open = undefined;
  });
  await page.goto("/login");
  const google = page.getByRole("button", { name: "Continue with Google", exact: true });
  await google.click();
  await expect(page.getByRole("alert")).toHaveText(
    "Google sign-in can't open in this browser tab. Refresh the page or try a private window with extensions turned off.",
  );
  await expect(google).toBeEnabled();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  expect(context.pages()).toHaveLength(1);
  await expect(page).toHaveURL(/\/login$/);
});
