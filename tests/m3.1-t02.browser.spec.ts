import { expect, test } from "@playwright/test";
import { withDatabase } from "../shared/server/database.mjs";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";

const base = process.env.M1_T08_BASE_URL!;
const output = process.env.M31_T02_EVIDENCE!;
const widths = [1280, 1051, 1050, 821, 820, 641, 640, 390];
const input = (packageId: string, weddingDate: string, weddingLocation: string, note: string | null) => ({ submissionKey: randomUUID(), packageId,
  customerName: "A".repeat(120), whatsapp: "+628123456789", email: "ayu@example.test", weddingDate,
  weddingStartTime: "10:30", weddingLocation, note });

test("live Booking Saya uses own snapshots and source hierarchy", async ({ browser, request }) => {
  test.setTimeout(240_000);
  const observations: Record<string, unknown> = {};
  expect((await request.get(`${base}/api/customer/bookings`)).status()).toBe(401);
  const owner = await browser.newContext();
  const other = await browser.newContext();
  try {
    for (const [context, label] of [[owner, "owner"], [other, "other"]] as const) {
      const response = await context.request.post(`${base}/api/auth/sign-up/email`, { data: {
        email: `m31-t02-${label}-${randomUUID()}@example.test`, name: label, password: "Disposable-Password-123" } });
      expect(response.ok()).toBe(true);
    }
    const page = await owner.newPage();
    await page.goto("/booking-saya");
    await expect(page.getByRole("heading", { name: /Belum ada booking/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Ringkasan booking" })).toContainText("0");
    await page.screenshot({ path: `${output}/empty.png`, fullPage: true });
    const packageId = await withDatabase(async (db) => {
      const item = (await db.query("INSERT INTO public.catalogue(catalogue_type_id,name,description,active) VALUES (1,$1,'',true) RETURNING id", ["I".repeat(120)])).rows[0].id;
      const itemTwo = (await db.query("INSERT INTO public.catalogue(catalogue_type_id,name,description,active) VALUES (1,'Second included service','',true) RETURNING id")).rows[0].id;
      const pkg = (await db.query("INSERT INTO public.master_package(name,description,duration_minutes,base_price,published,active) VALUES ($1,$2,240,999999999999.99,true,true) RETURNING id", ["P".repeat(120), "D".repeat(600)])).rows[0].id;
      await db.query("INSERT INTO public.package_catalogue(package_id,catalogue_id) VALUES ($1,$2)", [pkg, item]);
      await db.query("INSERT INTO public.package_catalogue(package_id,catalogue_id) VALUES ($1,$2)", [pkg, itemTwo]);
      return pkg as string;
    });
    async function create(weddingDate: string, location: string, note: string | null) {
      const response = await owner.request.post(`${base}/api/customer/bookings`, { data: input(packageId, weddingDate, location, note) });
      expect(response.status()).toBe(200);
      return (await response.json()).booking as { id: string };
    }
    const first = await create("2027-02-14", "Jakarta", null);
    await withDatabase(async (db) => {
      const promo = (await db.query("INSERT INTO public.promotion(title,description,discount_type,discount_value,starts_on,ends_on,published,active) VALUES ('Care offer','Ten percent','percentage',10,'2026-01-01','2027-12-31',true,true) RETURNING id")).rows[0].id;
      await db.query("INSERT INTO public.promotion_package(promotion_id,package_id) VALUES ($1,$2)", [promo, packageId]);
    });
    const second = await create("2027-02-15", "Bandung " + "L".repeat(400), "Long note ".repeat(100));
    await withDatabase(async (db) => {
      await db.query("UPDATE public.booking SET status='Booking Berhasil' WHERE id=$1", [second.id]);
      await db.query("INSERT INTO public.booking_status_history(booking_id,actor_id,from_status,to_status) SELECT id,customer_id,'Menunggu Konfirmasi','Booking Berhasil' FROM public.booking WHERE id=$1", [second.id]);
      await db.query("UPDATE public.master_package SET name='Changed catalogue',description='Changed' WHERE id=$1", [packageId]);
    });
    expect((await other.request.get(`${base}/api/customer/bookings/${first.id}`)).status()).toBe(404);
    expect((await request.get(`${base}/api/customer/bookings/${first.id}`)).status()).toBe(401);
    expect((await (await other.request.get(`${base}/api/customer/bookings`)).json()).booking).toEqual([]);
    await page.reload();
    await expect(page.getByRole("region", { name: "Ringkasan booking" })).toContainText("2");
    await expect(page.getByRole("heading", { name: "Status & Perkembangan" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText("P".repeat(120));
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText("Care offer");
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText("Second included service");
    await expect(page.getByRole("region", { name: "Detail booking" })).not.toContainText("Changed catalogue");
    await expect(page.locator("ol li")).toHaveCount(2);
    const list = page.getByRole("region", { name: "Daftar booking" });
    await list.getByRole("searchbox").fill("Jakarta");
    await expect(list.getByRole("button")).toHaveCount(1);
    await list.getByRole("combobox").selectOption("Booking Berhasil");
    await expect(list).toContainText("Tidak ada booking yang cocok");
    await list.getByRole("searchbox").fill("");
    await expect(list.getByRole("button")).toHaveCount(1);
    await list.getByRole("combobox").selectOption("Menunggu Konfirmasi");
    await expect(list.getByRole("button")).toHaveCount(1);
    await expect(list.getByRole("button").first()).toContainText(first.id);
    await list.getByRole("combobox").selectOption("all");
    await list.getByRole("button").first().focus();
    await list.getByRole("button").first().press("Enter");
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText(second.id);
    await page.route("**/api/customer/bookings/*", async (route) => {
      if (route.request().url().endsWith(first.id)) await new Promise((done) => setTimeout(done, 700));
      await route.continue();
    });
    await list.getByRole("button").nth(1).click();
    await expect(page.getByRole("status").filter({ hasText: "Memuat detail" })).toBeVisible();
    await list.getByRole("button").first().click();
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText(second.id);
    await page.waitForTimeout(850);
    await expect(page.getByRole("region", { name: "Detail booking" })).not.toContainText(first.id);
    await page.unrouteAll();
    await page.route(`**/api/customer/bookings/${first.id}`, (route) => route.abort());
    await list.getByRole("button").nth(1).click();
    await expect(page.getByRole("alert").filter({ hasText: "Detail booking belum" })).toBeVisible();
    await page.unrouteAll();
    await page.getByRole("button", { name: "Coba lagi" }).click();
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText(first.id);
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText("Tidak ada promo.");
    await expect(page.getByRole("region", { name: "Detail booking" })).toContainText("Tidak ada catatan tambahan.");
    await owner.grantPermissions(["clipboard-read", "clipboard-write"]);
    const summary = page.getByRole("button", { name: "Salin Ringkasan Booking" });
    await summary.click();
    await expect(page.getByRole("status").filter({ hasText: "Ringkasan booking berhasil disalin" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(first.id);
    const measurements: Record<string, unknown> = {};
    for (const width of widths) {
      await page.setViewportSize({ width, height: 960 });
      await page.evaluate(() => scrollTo(0, 0));
      measurements[width] = await page.evaluate(() => ({ viewport: innerWidth, scroll: document.documentElement.scrollWidth,
        crumb: (() => { const e = document.querySelector('nav[aria-label="Breadcrumb"]')!; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, font: getComputedStyle(e).fontSize }; })(),
        eyebrow: (() => { const e = document.querySelector('main')!.previousElementSibling!.querySelector('p')!; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; })() }));
      expect((measurements[width] as { scroll: number }).scroll).toBeLessThanOrEqual(width + 1);
      await page.screenshot({ path: `${output}/history-${width}.png`, fullPage: true });
    }
    for (const width of [1280, 820, 390]) {
      await page.setViewportSize({ width, height: 960 }); await page.goto("/booking");
      observations[`bookingIntro${width}`] = await page.evaluate(() => { const crumb = document.querySelector('nav[aria-label="Breadcrumb"]')!.getBoundingClientRect(); const title = document.querySelector("h1")!.getBoundingClientRect(); return { crumb: { x: crumb.x, y: crumb.y }, title: { x: title.x, y: title.y } }; });
      await page.screenshot({ path: `${output}/booking-${width}.png`, fullPage: true });
      await page.goto("/booking-saya");
    }
    await page.goto(`/booking?packageId=${packageId}`);
    await expect(page.getByRole("heading", { name: "Detail pendampingan" })).toBeVisible();
    await page.getByRole("button", { name: "Bulan berikutnya" }).click();
    await page.getByRole("button", { name: "2026-12-15, tersedia" }).click();
    await expect(page.getByLabel("Tanggal wedding")).toHaveValue("15 Desember 2026");
    await expect(page.getByLabel(/Nama lengkap/i)).toBeVisible();
    await page.goto("/booking-saya");
    await page.setViewportSize({ width: 640, height: 844 });
    await expect(page.getByRole("heading", { name: "Daftar Booking" })).toBeVisible();
    const cdp = await owner.newCDPSession(page);
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 640, height: 844, deviceScaleFactor: 2, mobile: false });
    observations.zoom = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
    await page.screenshot({ path: `${output}/history-200-percent.png`, fullPage: true });
    expect((observations.zoom as { scroll: number; viewport: number }).scroll).toBeLessThanOrEqual(641);
    await cdp.send("Emulation.clearDeviceMetricsOverride");
    const source = await browser.newPage();
    await source.goto(`file:///${resolve("project's goal/UI Reference/booking_saya.html").replaceAll("\\", "/")}`);
    for (const width of widths) { await source.setViewportSize({ width, height: 960 }); await source.screenshot({ path: `${output}/source-${width}.png`, fullPage: true }); }
    await source.close();
    observations.owner = { first: first.id, second: second.id, other: 404, anonymous: 401 };
    observations.measurements = measurements;
    execFileSync("docker", ["compose", "-p", process.env.M31_T02_DOCKER_PROJECT!, "-f", "compose.m2-local.yaml", "stop", "postgres"],
      { env: { ...process.env, M2_LOCAL_DB_PASSWORD: process.env.M31_T02_DOCKER_PASSWORD! }, stdio: "ignore" });
    await page.reload();
    await expect(page.getByRole("alert").filter({ hasText: "Booking belum dapat ditampilkan" })).toBeVisible();
    await page.screenshot({ path: `${output}/list-error.png`, fullPage: true });
    observations.listFailure = "PostgreSQL stopped; route rendered alert, not empty state";
    await writeFile(`${output}/observations.json`, JSON.stringify(observations, null, 2));
  } finally { await owner.close(); await other.close(); }
});
