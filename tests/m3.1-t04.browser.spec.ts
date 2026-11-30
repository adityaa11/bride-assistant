import { expect, test } from "@playwright/test";
import { join } from "node:path";

test("published cards preserve flag, parity, disclosure, reflow and independent state", async ({ page }) => {
  await page.goto("/m31-t04-harness");
  const publicCards = page.getByRole("region", { name: "public cards" }).locator("article");
  const customerCards = page.getByRole("region", { name: "customer cards" }).locator("article");
  for (const cards of [publicCards, customerCards]) {
    await expect(cards).toHaveCount(4);
    await expect(cards.nth(0).getByText("SIGNATURE CARE")).toBeVisible();
    await expect(cards.nth(1).getByText("SIGNATURE CARE")).toHaveCount(0);
    await expect(cards.nth(2).getByText("SIGNATURE CARE")).toBeVisible();
    await expect(cards.nth(3).getByText("SIGNATURE CARE")).toHaveCount(0);
    expect(await cards.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor))
      .not.toBe(await cards.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor));
    for (const card of [cards.nth(0), cards.nth(1)]) {
      const contrast = await card.evaluate((el) => {
        const parse = (value: string) => value.match(/[\d.]+/g)!.slice(0, 3).map(Number);
        const luminance = (color: number[]) => color.map((channel) => {
          const normalized = channel / 255;
          return normalized <= .04045 ? normalized / 12.92 : ((normalized + .055) / 1.055) ** 2.4;
        }).reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
        const text = luminance(parse(getComputedStyle(el).color));
        const background = luminance(parse(getComputedStyle(el).backgroundColor));
        return (Math.max(text, background) + .05) / (Math.min(text, background) + .05);
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
    const detail = cards.nth(1).getByRole("button", { name: "Detail Paket" });
    await detail.focus();
    expect(await detail.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    const detailsId = await detail.getAttribute("aria-controls");
    await expect(cards.nth(1).locator(`[id="${detailsId}"]`)).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(cards.nth(1).getByRole("button", { name: "Tutup Detail" })).toHaveAttribute("aria-expanded", "true");
    await expect(cards.nth(1).getByText("Rincian layanan belum tersedia.")).toBeVisible();
    await expect(cards.nth(0).getByRole("button", { name: "Detail Paket" })).toHaveAttribute("aria-expanded", "false");
    await cards.nth(1).getByRole("button", { name: "Tutup Detail" }).click();
    await expect(cards.nth(1).getByRole("button", { name: "Detail Paket" })).toHaveAttribute("aria-expanded", "false");
  }
  await page.getByRole("heading", { name: "public" }).click();
  await page.screenshot({ path: join(process.env.M31_T04_EVIDENCE!, "odd-badges.png"), fullPage: true });
  await page.getByRole("button", { name: "Ubah Urutan" }).click();
  await expect(publicCards.first()).toHaveAttribute("data-package-id", "empty");
  await expect(publicCards.nth(1)).toHaveAttribute("data-package-id", "long");
  await expect(publicCards.first().getByText("SIGNATURE CARE")).toHaveCount(0);
  await expect(publicCards.nth(1).getByText("SIGNATURE CARE")).toBeVisible();
  await publicCards.nth(1).getByRole("button", { name: "Detail Paket" }).click();
  await expect(publicCards.nth(1).getByText("Layanan panjang 12", { exact: false })).toBeVisible();
  await expect(publicCards.nth(1).getByText("Penawaran spesial")).toBeVisible();
  await page.screenshot({ path: join(process.env.M31_T04_EVIDENCE!, "reordered-even-badges.png"), fullPage: true });
  await publicCards.nth(1).getByRole("button", { name: "Tutup Detail" }).click();
  await page.getByRole("button", { name: "Semua Signature Care" }).click();
  for (const cards of [publicCards, customerCards]) {
    for (let index = 0; index < 4; index++) {
      await expect(cards.nth(index).getByText("SIGNATURE CARE")).toBeVisible();
    }
    expect(await cards.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor))
      .not.toBe(await cards.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor));
  }
  await page.getByRole("heading", { name: "public" }).click();
  await page.screenshot({ path: join(process.env.M31_T04_EVIDENCE!, "all-badged.png"), fullPage: true });
  await page.setViewportSize({ width: 640, height: 700 });
  await page.evaluate(() => { document.documentElement.style.zoom = "2"; });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: join(process.env.M31_T04_EVIDENCE!, "narrow-zoom.png"), fullPage: true });
});
