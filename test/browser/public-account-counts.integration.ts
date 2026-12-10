import { expect, test } from "@playwright/test";

const origin = "http://127.0.0.1:5173";

for (const { locale, path, surface } of [
  { locale: "zh-CN", path: "/", surface: ".landing" },
  { locale: "zh-CN", path: "/pricing", surface: ".pricing-page" },
  { locale: "en", path: "/en", surface: ".landing" },
  { locale: "en", path: "/en/pricing", surface: ".pricing-page" },
]) {
  test(`${path} displays the values returned by the public API`, async ({ page }) => {
    const responsePromise = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/public/account-counts",
    );
    await page.goto(`${origin}${path}`);

    const response = await responsePromise;
    expect(response.status()).toBe(200);
    const counts: { users: number; plus?: number | null } = await response.json();
    expect(Number.isSafeInteger(counts.users)).toBe(true);
    expect(counts.users).toBeGreaterThanOrEqual(0);

    const number = new Intl.NumberFormat(locale);
    const expected = [number.format(counts.users)];
    if (counts.plus !== null && counts.plus !== undefined) {
      expected.push(number.format(counts.plus));
    }

    const section = page.locator(`${surface} .public-account-counts`);
    await expect(section).toBeVisible();
    await expect(section.locator("dd")).toHaveText(expected);
  });
}
