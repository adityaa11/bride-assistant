import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { withDatabase } from "../shared/server/database.mjs";

const output = process.env.M31_T05_EVIDENCE!;
const base = process.env.M1_T08_BASE_URL!;
const names = ["A Care", "B Care", "C Care", `D ${"N".repeat(118)}`];
const longDescription = "A careful companion through every wedding moment. ".repeat(13);
const cards = (page: Page) => page.locator("#products article[data-package-id], #packages article[data-package-id]");

async function checkRoute(page: Page, route: string, ids: string[], label: string) {
  await page.goto(route);
  const list = cards(page);
  await expect(list).toHaveCount(4);
  for (let index = 0; index < 4; index++) {
    await expect(list.nth(index)).toHaveAttribute("data-package-id", ids[index]);
    await expect(list.nth(index)).toHaveAttribute("data-position", String(index + 1));
    await expect(list.nth(index).getByText("SIGNATURE CARE")).toHaveCount(index % 2 === 0 ? 1 : 0);
    await expect(list.nth(index).getByRole("link", { name: /PILIH PAKET/i })).toHaveAttribute("href", `/booking?packageId=${ids[index]}`);
  }
  expect(await list.nth(0).evaluate((node) => getComputedStyle(node).backgroundColor))
    .not.toBe(await list.nth(1).evaluate((node) => getComputedStyle(node).backgroundColor));
  await expect(list.nth(1)).toContainText("Service & Actions");
  await expect(list.nth(1).locator("p[class*='price']")).toHaveText("Harga: Rp. 1.250.000");
  await expect(list.nth(1).locator("p[class*='price']")).toBeVisible();
  await expect(list.nth(0).locator("p[class*='price']")).toHaveText("Harga: Rp. 200.000");
  await expect(list.nth(0).locator("li")).toHaveCount(1);
  const selectionWidth = await list.nth(1).getByRole("link", { name: /PILIH PAKET/i }).evaluate((node) => node.getBoundingClientRect().width);
  const cardWidth = await list.nth(1).evaluate((node) => node.getBoundingClientRect().width);
  expect(selectionWidth).toBeGreaterThan(cardWidth - 70);
  const toggle = list.nth(1).getByRole("button", { name: "Detail Paket" });
  await expect(toggle).toBeVisible();
  await toggle.focus();
  await expect(toggle).toBeFocused();
  expect(await toggle.evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe("none");
  const controls = await toggle.getAttribute("aria-controls");
  await expect(list.nth(1).locator(`[id="${controls}"]`)).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(list.nth(1).getByRole("button", { name: "Tutup Detail" })).toHaveAttribute("aria-expanded", "true");
  await expect(list.nth(1).locator("h3")).toHaveText("B Care");
  await expect(list.nth(1).locator("p[class*='price']")).toHaveText("Harga: Rp. 1.250.000");
  await expect(list.nth(1).getByRole("link", { name: /PILIH PAKET/i })).toBeVisible();
  await expect(list.nth(1)).toContainText(longDescription);
  await expect(list.nth(1)).toContainText("Service 12");
  await expect(list.nth(1)).toContainText("Action 1");
  await expect(list.nth(1)).toContainText("Care offer");
  await expect(list.nth(2).locator("li:visible")).toHaveCount(3);
  await list.nth(2).getByRole("button", { name: "Detail Paket" }).click();
  await expect(list.nth(2).locator("li:visible")).toHaveCount(12);
  await list.nth(2).getByRole("button", { name: "Tutup Detail" }).click();
  await expect(list.nth(3).getByText("Rincian layanan belum tersedia.")).toBeVisible();
  await list.nth(3).getByRole("button", { name: "Detail Paket" }).click();
  await expect(list.nth(3)).toContainText("Rincian layanan belum tersedia.");
  await expect(list.nth(3).locator("h3")).toHaveText(names[3]);
  expect(await list.nth(3).getByText("Rincian layanan belum tersedia.").evaluate((node) => getComputedStyle(node).color))
    .toBe(await list.nth(3).locator("div[class*='facts']").evaluate((node) => getComputedStyle(node).color));
  await expect(list.nth(3)).not.toContainText("Belum ada penawaran aktif.");
  await expect(list.nth(0).getByRole("button", { name: "Detail Paket" })).toHaveAttribute("aria-expanded", "false");
  const heights = await list.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
  expect(heights[1]).toBeGreaterThan(heights[0]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({ path: join(output, `${label}-desktop.png`), fullPage: true });
  await list.nth(1).getByRole("button", { name: "Tutup Detail" }).click();
  await list.nth(3).getByRole("button", { name: "Tutup Detail" }).click();
  await page.setViewportSize({ width: 870, height: 774 });
  expect(await page.locator(route === "/" ? "#products article[data-package-id]" : "#packages article[data-package-id]").first().evaluate((node) => getComputedStyle(node.parentElement!).gridTemplateColumns.split(" ").length)).toBe(2);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(output, `${label}-870.png`), fullPage: true });
  await list.first().locator("..").screenshot({ path: join(output, `${label}-grid-870.png`) });
  for (const width of [826, 390]) {
    await page.setViewportSize({ width, height: 900 });
    if (width === 390) expect(await list.first().evaluate((node) => getComputedStyle(node.parentElement!).gridTemplateColumns.split(" ").length)).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: join(output, `${label}-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 640, height: 900 });
  await page.evaluate(() => { document.documentElement.style.zoom = "2"; });
  await page.screenshot({ path: join(output, `${label}-zoom.png`), fullPage: true });
  const sectionFit = await page.evaluate((selector) => {
    const section = document.querySelector(selector)!;
    return { width: section.clientWidth, scroll: section.scrollWidth };
  }, route === "/" ? "#products" : "#packages");
  expect(sectionFit.scroll).toBeLessThanOrEqual(sectionFit.width + 1);
  await page.evaluate(() => { document.documentElement.style.zoom = ""; });
  await page.setViewportSize({ width: 1280, height: 960 });
  await list.nth(2).getByRole("link", { name: /PILIH PAKET/i }).click();
  await expect(page).toHaveURL(new RegExp(`/booking\\?packageId=${ids[2]}`));
  await expect(page.getByRole("combobox", { name: "Pilihan Paket" })).toHaveValue(ids[2]);
  await expect(page.getByText("PAKET PILIHAN")).toBeVisible();
  await expect(page.getByRole("heading", { name: "C Care", exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Pilih Tanggal/).first()).toBeVisible();
  await expect(page.getByLabel("Tanggal wedding *")).toHaveValue("");
  await expect(page.getByRole("button", { name: /Ajukan Booking/ })).toBeDisabled();
}

test("live public and customer cards use published facts, flag, parity and booking handoff", async ({ page, browser }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  await expect(page.locator("#products")).toContainText("Belum ada paket yang dipublikasikan");
  await expect(page.locator("#booking [role=status]")).toContainText("Pilihan booking belum tersedia");
  await expect(page.locator("#booking")).not.toContainText("Paket pilihan");
  await writeFile(join(output, "booking-empty-ax.txt"), await page.locator("#booking").ariaSnapshot());
  await page.locator("#booking").screenshot({ path: join(output, "booking-empty-desktop.png") });
  await page.screenshot({ path: join(output, "public-empty.png"), fullPage: true });
  const customer = await browser.newContext();
  try {
    const signup = await customer.request.post(`${base}/api/auth/sign-up/email`, { data: {
      email: `m31-t05-${randomUUID()}@example.test`, name: "Customer", password: "Disposable-Password-123" } });
    expect(signup.ok()).toBe(true);
    const customerPage = await customer.newPage();
    const publicPage = await customer.newPage();
    await customerPage.goto("/beranda");
    await expect(customerPage.locator("#packages")).toContainText("Belum ada paket yang dipublikasikan");
    await customerPage.screenshot({ path: join(output, "customer-empty.png"), fullPage: true });
    const ids = await withDatabase(async (db) => {
      const serviceIds = [];
      for (let index = 0; index < 12; index++) {
        serviceIds.push((await db.query("INSERT INTO public.catalogue(catalogue_type_id,name,description,active) VALUES (1,$1,'',true) RETURNING id", [`Service ${index + 1}`])).rows[0].id as string);
      }
      const actionId = (await db.query("INSERT INTO public.catalogue(catalogue_type_id,name,description,active) VALUES (2,'Action 1','',true) RETURNING id")).rows[0].id as string;
      const packageIds = [];
      for (let index = 0; index < 4; index++) {
        packageIds.push((await db.query("INSERT INTO public.master_package(name,description,duration_minutes,base_price,published,active,signature_care) VALUES ($1,$2,240,$3,true,true,$4) RETURNING id",
          [names[index], index === 1 ? longDescription : index === 2 ? "C".repeat(120) : index === 3 ? "" : "A thoughtful companion", index === 0 ? 200000 : 1250000, index % 2 === 0])).rows[0].id as string);
      }
      await db.query("INSERT INTO public.package_catalogue(package_id,catalogue_id) VALUES ($1,$2)", [packageIds[0], serviceIds[0]]);
      for (const item of serviceIds) await db.query("INSERT INTO public.package_catalogue(package_id,catalogue_id) VALUES ($1,$2)", [packageIds[1], item]);
      for (const item of serviceIds) await db.query("INSERT INTO public.package_catalogue(package_id,catalogue_id) VALUES ($1,$2)", [packageIds[2], item]);
      await db.query("INSERT INTO public.package_catalogue(package_id,catalogue_id) VALUES ($1,$2)", [packageIds[1], actionId]);
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const offer = (await db.query("INSERT INTO public.promotion(title,description,discount_type,discount_value,starts_on,ends_on,published,active) VALUES ('Care offer','A gentle saving','percentage',10,$1,$1,true,true) RETURNING id", [today])).rows[0].id;
      await db.query("INSERT INTO public.promotion_package(promotion_id,package_id) VALUES ($1,$2)", [offer, packageIds[1]]);
      await db.query("INSERT INTO public.master_package(name,description,duration_minutes,base_price,published,active,signature_care) VALUES ('Draft Care','',60,100,false,true,true),('Inactive Care','',60,100,true,false,true)");
      return packageIds;
    });
    expect((await (await page.request.get("/api/public/packages")).json()).packages).toHaveLength(4);
    await page.goto("/");
    await expect(cards(page)).toHaveCount(4);
    await expect(cards(page).nth(2).getByRole("link", { name: /PILIH PAKET/i })).toHaveAttribute("href", `/booking?packageId=${ids[2]}`);
    const booking = page.locator("#booking");
    await expect(booking).toContainText("Tanggal dipilih setelah masuk ke halaman booking");
    await expect(booking).not.toContainText("pengajuan booking akan hadir");
    await expect(booking).not.toContainText("Belum ada paket dipilih");
    await expect(booking.getByRole("link", { name: /LIHAT PAKET/i })).toHaveAttribute("href", "#products");
    await expect(booking.getByRole("link", { name: /DAFTAR AKUN/i })).toHaveAttribute("href", "/daftar");
    await expect(booking.getByRole("link", { name: /MASUK AKUN/i })).toHaveAttribute("href", "/masuk");
    await writeFile(join(output, "booking-published-ax.txt"), await booking.ariaSnapshot());
    for (const link of await booking.getByRole("link").all()) {
      await link.focus();
      await expect(link).toBeFocused();
      expect(await link.evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe("none");
    }
    await booking.screenshot({ path: join(output, "booking-keyboard-focus.png") });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await booking.screenshot({ path: join(output, "booking-desktop.png") });
    await page.setViewportSize({ width: 390, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: join(output, "booking-mobile.png"), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 960 });
    await booking.getByRole("link", { name: /LIHAT PAKET/i }).click();
    await expect(page).toHaveURL(/\/#products$/);
    await expect(page.locator("#products article[data-package-id]")).toHaveCount(4);
    await booking.getByRole("link", { name: /DAFTAR AKUN/i }).click();
    await expect(page).toHaveURL(/\/daftar$/);
    await page.goto("/");
    await page.locator("#booking").getByRole("link", { name: /MASUK AKUN/i }).click();
    await expect(page).toHaveURL(/\/masuk$/);
    await checkRoute(publicPage, "/", ids, "public");
    await checkRoute(customerPage, "/beranda", ids, "customer");
    await withDatabase(async (db) => { await db.query("UPDATE public.master_package SET name='Z Care' WHERE id=$1", [ids[0]]); });
    for (const [routePage, route, label] of [[publicPage, "/", "public"], [customerPage, "/beranda", "customer"]] as const) {
      await routePage.goto(route);
      const list = cards(routePage);
      await expect(list.nth(1)).toHaveAttribute("data-package-id", ids[2]);
      await expect(list.nth(3)).toHaveAttribute("data-package-id", ids[0]);
      await expect(list.nth(1).getByText("SIGNATURE CARE")).toBeVisible();
      await expect(list.nth(3).getByText("SIGNATURE CARE")).toBeVisible();
      await expect(list.nth(0).getByText("SIGNATURE CARE")).toHaveCount(0);
      await routePage.screenshot({ path: join(output, `${label}-reordered.png`), fullPage: true });
    }
    await withDatabase(async (db) => {
      await db.query("UPDATE public.master_package SET signature_care=false WHERE id=$1", [ids[2]]);
      await db.query("UPDATE public.master_package SET signature_care=true WHERE id=$1", [ids[1]]);
    });
    for (const [routePage, route] of [[publicPage, "/"], [customerPage, "/beranda"]] as const) {
      await routePage.goto(route);
      const list = cards(routePage);
      await expect(list.nth(0)).toHaveAttribute("data-package-id", ids[1]);
      await expect(list.nth(0).getByText("SIGNATURE CARE")).toBeVisible();
      await expect(list.nth(1)).toHaveAttribute("data-package-id", ids[2]);
      await expect(list.nth(1).getByText("SIGNATURE CARE")).toHaveCount(0);
      await routePage.screenshot({ path: join(output, `${route === "/" ? "public" : "customer"}-toggled.png`), fullPage: true });
    }
    for (const count of [3, 2, 1, 0]) {
      await withDatabase(async (db) => { await db.query("UPDATE public.master_package SET published=false WHERE id=$1", [ids[count]]); });
      await page.goto("/"); await customerPage.goto("/beranda");
      await expect(cards(page)).toHaveCount(count);
      await expect(cards(customerPage)).toHaveCount(count);
      if (count === 1) {
        await page.screenshot({ path: join(output, "public-one.png"), fullPage: true });
        await customerPage.screenshot({ path: join(output, "customer-one.png"), fullPage: true });
      }
    }
    await expect(page.locator("#products")).toContainText("Belum ada paket yang dipublikasikan");
    await expect(page.locator("#booking [role=status]")).toContainText("Pilihan booking belum tersedia");
    await page.locator("#booking").screenshot({ path: join(output, "booking-empty-after-publication.png") });
    await expect(customerPage.locator("#packages")).toContainText("Belum ada paket yang dipublikasikan");
    // Break only the package read in this disposable database; auth must remain available for /beranda.
    await withDatabase(async (db) => { await db.query("ALTER TABLE public.master_package RENAME TO master_package_test_unavailable"); });
    await page.goto("/"); await customerPage.goto("/beranda");
    await expect(page.locator("#products")).toContainText("Paket belum dapat dimuat");
    await expect(page.locator("#booking [role=alert]")).toContainText("Pilihan paket belum dapat dimuat");
    await expect(page.locator("#booking")).not.toContainText("Pilihan booking belum tersedia saat ini");
    await writeFile(join(output, "booking-error-ax.txt"), await page.locator("#booking").ariaSnapshot());
    await page.locator("#booking").screenshot({ path: join(output, "booking-error-desktop.png") });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.screenshot({ path: join(output, "booking-error-mobile.png"), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 960 });
    await expect(customerPage.locator("#packages")).toContainText("Paket belum dapat dimuat");
    await page.screenshot({ path: join(output, "public-error.png"), fullPage: true });
    await customerPage.screenshot({ path: join(output, "customer-error.png"), fullPage: true });
  } finally { await customer.close(); }
});
