import { expect, test } from "@playwright/test";
import type { BrowserContext } from "@playwright/test";
import { runAdminCommand } from "../scripts/admin-command.mjs";
import { withDatabase } from "../shared/server/database.mjs";

test("Signature Care create, edit, replay, public projection and command boundary", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const email = `m31-t03-${Date.now()}@example.test`;
  const password = "Disposable-Password-123";
  const prompts = [password, password];
  expect(await runAdminCommand(["bootstrap", "--email", email, "--name", "M3.1 Admin"], {
    prompt: async () => prompts.shift() ?? "", write: () => {},
  })).toBe(0);
  const db = <T>(work: (client: { query: (sql: string, values?: unknown[]) => Promise<{ rows: T[] }> }) => Promise<T>) => withDatabase(work);
  const empty = await page.request.get("/api/public/packages");
  expect((await empty.json()).packages).toEqual([]);
  await page.goto("/admin/packages");
  await expect(page).toHaveURL(/\/admin\/masuk/);
  await page.getByLabel("Alamat email").fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  await page.getByRole("button", { name: /Masuk Akun/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/catalogue");
  await page.getByRole("button", { name: "New Service / Action" }).click();
  await page.getByLabel("Nama", { exact: true }).fill("Care service");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Care service" })).toBeVisible();
  await page.goto("/admin/packages");
  await page.getByRole("button", { name: "New Master Package" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(await page.getByLabel("Nama", { exact: true }).evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);
  await page.getByLabel("Nama", { exact: true }).fill("Care package");
  await page.getByLabel("Care service").check();
  await page.getByLabel("Harga dasar (Rp)").fill("1000000");
  await expect(page.getByLabel("Signature Care")).not.toBeChecked();
  await page.getByLabel("Published").check();
  let captured: { body: string; headers: Record<string, string> } | undefined;
  let releaseSave!: () => void;
  const pendingSave = new Promise<void>((done) => { releaseSave = done; });
  await page.route("**/admin/packages", async (route) => {
    if (route.request().headers()["next-action"] && !captured) {
      captured = { body: route.request().postData() ?? "", headers: route.request().headers() };
      await pendingSave;
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Menyimpan…" })).toBeDisabled();
  await page.screenshot({ path: `${process.env.M31_T03_EVIDENCE}/admin-pending.png`, fullPage: true });
  releaseSave();
  await expect(page.getByRole("heading", { name: "Care package" })).toBeVisible();
  const packageRow = await db<{ id: string; signature_care: boolean; base_price: string }>(async (client) =>
    (await client.query("SELECT id, signature_care, base_price FROM public.master_package WHERE name='Care package'")).rows[0]);
  expect(packageRow.signature_care).toBe(false);
  expect((await (await page.request.get("/api/public/packages")).json()).packages[0].signatureCare).toBe(false);
  const action = captured!;
  const headers = { "next-action": action.headers["next-action"], "content-type": action.headers["content-type"],
    "next-router-state-tree": action.headers["next-router-state-tree"], origin: process.env.M1_T08_BASE_URL! };
  const post = async (context: BrowserContext, body: string, code: string) => {
    const response = await context.request.post(`${process.env.M1_T08_BASE_URL}/admin/packages`, { data: body, headers });
    expect((await response.text())).toContain(`"code":"${code}"`);
  };
  const replay = await page.request.post("/admin/packages", { data: action.body, headers });
  expect((await replay.text())).toContain('"ok":true');
  const changed = action.body.replace('"signature_care":false', '"signature_care":true');
  expect(changed).not.toBe(action.body);
  await post(page.context(), changed, "CONFLICT");
  const invalid = action.body.replace('"signature_care":false', '"signature_care":"yes"');
  await post(page.context(), invalid, "INVALID_INPUT");
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Care package", exact: true }) });
  await card.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByLabel("Signature Care")).not.toBeChecked();
  await page.getByLabel("Signature Care").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Care package" })).toBeVisible();
  await page.reload();
  await card.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByLabel("Signature Care")).toBeChecked();
  await page.screenshot({ path: `${process.env.M31_T03_EVIDENCE}/admin-checked.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `${process.env.M31_T03_EVIDENCE}/admin-checked-mobile.png`, fullPage: true });
  await page.setViewportSize({ width: 1280, height: 960 });
  await page.getByRole("button", { name: "Cancel" }).click();
  expect(await db<{ signature_care: boolean }>(async (client) =>
    (await client.query("SELECT signature_care FROM public.master_package WHERE id=$1", [packageRow.id])).rows[0])).toEqual({ signature_care: true });
  const api = (await (await page.request.get("/api/public/packages")).json()).packages;
  expect(api).toHaveLength(1);
  expect(api[0].signatureCare).toBe(true);
  expect(api[0].basePrice).toBe(Number(packageRow.base_price));
  expect(api[0].basePrice).toBe(1000000);
  const second = page.getByRole("button", { name: "New Master Package" });
  await second.click();
  await page.getByLabel("Nama", { exact: true }).fill("Another Care package");
  await page.getByLabel("Care service").check();
  await page.getByLabel("Signature Care").check();
  await page.getByLabel("Published").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Another Care package" })).toBeVisible();
  expect((await (await page.request.get("/api/public/packages")).json()).packages.map((p: { signatureCare: boolean }) => p.signatureCare)).toEqual([true, true]);
  const customer = await browser.newContext(); const anonymous = await browser.newContext();
  try {
    expect((await customer.request.post(`${process.env.M1_T08_BASE_URL}/api/auth/sign-up/email`, {
      data: { email: `customer-${Date.now()}@example.test`, name: "Customer", password },
    })).ok()).toBe(true);
    await post(customer, action.body, "FORBIDDEN");
    await post(anonymous, action.body, "AUTHENTICATION_REQUIRED");
  } finally { await customer.close(); await anonymous.close(); }
  const after = await db<{ count: string }>(async (client) => (await client.query("SELECT count(*) FROM public.master_package")).rows[0]);
  expect(Number(after.count)).toBe(2);
  await card.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Signature Care").uncheck();
  await page.getByLabel("Published").uncheck();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Edit Master Package" })).toHaveCount(0);
  const cleared = await db<{ signature_care: boolean; published: boolean }>(async (client) =>
    (await client.query("SELECT signature_care, published FROM public.master_package WHERE id=$1", [packageRow.id])).rows[0]);
  expect(cleared).toEqual({ signature_care: false, published: false });
  expect((await (await page.request.get("/api/public/packages")).json()).packages).toHaveLength(1);
  await page.reload(); await card.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByLabel("Signature Care")).not.toBeChecked();
  await page.screenshot({ path: `${process.env.M31_T03_EVIDENCE}/admin-unchecked.png`, fullPage: true });
  await page.getByRole("button", { name: "Cancel" }).click();
  await db(async (client) => { await client.query("UPDATE public.master_package SET active=false WHERE name='Another Care package'"); return null; });
  expect((await (await page.request.get("/api/public/packages")).json()).packages).toEqual([]);
  console.log(JSON.stringify({ status: "PASS", createDefault: false, setClear: true, replayConflict: true,
    invalidUnauthorized: true, multipleFlagged: true, draftArchivedExcluded: true, priceUnchanged: true }));
});
