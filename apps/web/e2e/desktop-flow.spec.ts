import { expect, test } from "@playwright/test";

const responseBySuffix: Record<string, string> = {
  u: "uang",
  g: "gokil",
  ang: "angpau"
};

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

test("two desktop players can start a match, reject an invalid word, and finish by timer", async ({
  browser,
  page,
  isMobile
}) => {
  test.skip(isMobile, "desktop-only assertion");
  test.setTimeout(90_000);

  const guestContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const guestPage = await guestContext.newPage();

  try {
    await page.goto("/");
    await page.getByLabel("Nickname").fill("Host");
    await page.getByRole("button", { name: /buat room/i }).click();
    await page.waitForURL(/\/room\/[A-Z0-9]{6}$/);

    const roomCode = page.url().split("/").at(-1);
    if (!roomCode) throw new Error("room code not found");

    await page.getByLabel("Mode").selectOption("medium");
    await page.getByLabel("Nyawa global").fill("2");
    await page.getByLabel("Timer giliran").fill("10");

    await guestPage.goto("/");
    await guestPage.getByLabel("Nickname").fill("Guest");
    await guestPage.getByLabel("Kode room").fill(roomCode);
    await guestPage.getByRole("button", { name: /gabung/i }).click();
    await guestPage.waitForURL(new RegExp(`/room/${roomCode}$`));

    await page.getByRole("button", { name: /mulai permainan/i }).click();
    await expect(page.getByRole("heading", { name: /permainan berjalan/i })).toBeVisible();
    await expect(guestPage.getByRole("heading", { name: /permainan berjalan/i })).toBeVisible();

    await expect(page.getByText("u", { exact: true }).first()).toBeVisible();
    await page.getByPlaceholder("Masukkan kata").fill("uang");
    await page.getByRole("button", { name: /kirim/i }).click();

    await expect(page.getByText(/uang diterima/i)).toBeVisible();
    await expect(guestPage.getByText(/uang diterima/i)).toBeVisible();

    const suffix = (await guestPage.locator(".status-grid strong").nth(0).textContent())?.trim().toLowerCase() ?? "";
    const validReply = responseBySuffix[suffix];
    expect(validReply).toBeTruthy();

    await guestPage.getByPlaceholder("Masukkan kata").fill("biru");
    await guestPage.getByRole("button", { name: /kirim/i }).click();
    await expect(guestPage.getByText(/biru ditolak/i)).toBeVisible();
    await expect(guestPage.getByText("1/5", { exact: true })).toBeVisible();

    await guestPage.getByPlaceholder("Masukkan kata").fill(validReply);
    await guestPage.getByRole("button", { name: /kirim/i }).click();
    await expect(page.getByText(new RegExp(`${validReply} diterima`, "i"))).toBeVisible();

    await expect(page.getByText(/1 nyawa/i)).toBeVisible({ timeout: 15_000 });
    await expect(guestPage.getByText(/1 nyawa/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/permainan selesai/i)).toBeVisible({ timeout: 40_000 });
    await expect(page.getByText(/pemenang:\s*guest/i)).toBeVisible({ timeout: 40_000 });
  } finally {
    await guestContext.close();
  }
});
