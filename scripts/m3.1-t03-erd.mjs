import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { withDatabase } from "../shared/server/database.mjs";

const output = resolve(process.argv[2] ?? ".local-storage/m3.1-t03");
const affected = ["master_package", "package_catalogue", "package_bundle", "promotion_package", "booking"];
const actual = await withDatabase(async (db) => {
  const migrations = (await db.query("SELECT version FROM public.schema_migrations ORDER BY version")).rows.map((row) => row.version);
  const column = (await db.query(`SELECT data_type, is_nullable, column_default FROM information_schema.columns
    WHERE table_schema='public' AND table_name='master_package' AND column_name='signature_care'`)).rows;
  const constraints = (await db.query(`SELECT c.conrelid::regclass::text AS source, c.contype,
    CASE WHEN c.contype='f' THEN c.confrelid::regclass::text END AS target,
    array(SELECT a.attname FROM unnest(c.conkey) WITH ORDINALITY k(num,ord)
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.num ORDER BY k.ord) AS columns
    FROM pg_constraint c WHERE c.conrelid=ANY($1::regclass[]) AND c.contype IN ('p','f')
    ORDER BY source, c.contype, columns`, [affected.map((table) => `public.${table}`)])).rows;
  return { migrations, column, constraints };
});
assert.deepEqual(actual.migrations, ["0001", "0002", "0003", "0004", "0005", "0006"]);
assert.deepEqual(actual.column, [{ data_type: "boolean", is_nullable: "NO", column_default: "false" }]);
const format = (row) => `${row.source}:${row.contype}:${String(row.columns).replaceAll(/[{}]/g, "")}:${row.target ?? ""}`;
assert.deepEqual(actual.constraints.map(format).sort(), [
  "master_package:p:id:",
  "package_catalogue:p:package_id,catalogue_id:",
  "package_catalogue:f:package_id:master_package", "package_catalogue:f:catalogue_id:catalogue",
  "package_bundle:p:package_id,bundle_id:",
  "package_bundle:f:package_id:master_package", "package_bundle:f:bundle_id:bundle",
  "promotion_package:p:promotion_id,package_id:",
  "promotion_package:f:package_id:master_package", "promotion_package:f:promotion_id:promotion",
  "booking:p:id:", "booking:f:package_id:master_package", "booking:f:promotion_id:promotion",
  'booking:f:customer_id:auth."user"',
].sort());
const proposed = await readFile(resolve(".atlas/evidence/m3.1-t03/signature-care-proposed-erd-amended-0004.svg"), "utf8");
const svg = proposed.replaceAll("Proposed M3.1-T03 Signature Care before and after ERD", "Actual M3.1-T03 Signature Care before and after ERD")
  .replace("M3.1-T03 · amended 0004 proposal", "M3.1-T03 · actual fresh Docker schema")
  .replace("BEFORE · current 0004 schema", "BEFORE · committed prior 0004 schema")
  .replace("AFTER · amended 0004, fresh DB", "AFTER · migrated amended 0004, fresh DB")
  .replaceAll("Other FK targets: catalogue.id PK; bundle.id PK; promotion.id PK.",
    "Other targets: catalogue.id PK; bundle.id PK; promotion.id PK; booking.customer_id FK → auth.user.id PK.")
  .replaceAll("Each target 1 : 0..N join rows; booking.promotion_id is optional.",
    "Each target 1 : 0..N child rows; booking.promotion_id is optional.");
await mkdir(output, { recursive: true });
await writeFile(resolve(output, "actual-erd.svg"), svg);
await writeFile(resolve(output, "schema.json"), JSON.stringify(actual, null, 2));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1840, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(resolve(output, "actual-erd.svg")).href);
  await page.screenshot({ path: resolve(output, "actual-erd.png") });
} finally { await browser.close(); }
console.log(JSON.stringify({ status: "PASS", migrations: actual.migrations, column: actual.column[0], constraints: actual.constraints.length }));
