import { expect, test } from "@playwright/test";

test("desktop home shows room actions", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop-only assertion");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "WordyChainID" })).toBeVisible();
  await expect(page.getByRole("button", { name: /buat room/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /gabung/i })).toBeVisible();
});

test("mobile viewport is blocked", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile-only assertion");
  await page.goto("/");
  await expect(page.getByText(/hanya tersedia untuk desktop atau laptop/i)).toBeVisible();
});
