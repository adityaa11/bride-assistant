import { spawn, execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";

const route = resolve("app/m31-t04-harness");
const output = resolve(process.argv[2] ?? ".local-storage/m3.1-t04");
const port = 3404;
const project = `bride-m31-t04-${randomBytes(5).toString("hex")}`;
const password = randomBytes(24).toString("hex");
const dockerEnv = { ...process.env, M2_LOCAL_DB_PASSWORD: password, M2_LOCAL_PG_PORT: "0" };
const docker = (...args) => execFileSync("docker", ["compose", "-p", project, "-f", "compose.m2-local.yaml", ...args],
  { env: dockerEnv, encoding: "utf8" }).trim();
let server; let started = false;
const nextEnvBefore = await readFile(resolve("next-env.d.ts"));
try {
  try { await stat(route); throw new Error("Test route already exists; refusing to overwrite it"); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  await mkdir(route);
  await copyFile("tests/fixtures/m3.1-t04-page.tsx", resolve(route, "page.tsx"));
  await mkdir(output, { recursive: true });
  docker("up", "-d", "--wait"); started = true;
  const dbPort = Number(docker("port", "postgres", "5432").split(":").at(-1));
  const env = { ...dockerEnv, M1_T08_BASE_URL: `http://localhost:${port}`, M31_T04_EVIDENCE: output,
    DATABASE_MODE: "local", DATABASE_EXPECTED_NAME: "bride_local",
    DATABASE_URL: `postgresql://bride_local:${password}@127.0.0.1:${dbPort}/bride_local` };
  execFileSync(process.execPath, ["scripts/m2-migrate.mjs"], { env, stdio: "inherit" });
  execFileSync(process.execPath, ["scripts/m3.1-t03-erd.mjs", output], { env, stdio: "inherit" });
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(port)], { env, stdio: "inherit" });
  for (let attempt = 0; attempt < 120; attempt++) {
    try { const response = await fetch(`${env.M1_T08_BASE_URL}/m31-t04-harness`); if (response.ok) break; }
    catch {}
    if (attempt === 119) throw new Error("Test route did not start");
    await new Promise((done) => setTimeout(done, 500));
  }
  execFileSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "tests/m3.1-t04.browser.spec.ts"], { env, stdio: "inherit" });
  console.log(JSON.stringify({ status: "PASS", output }));
} finally {
  server?.kill();
  await rm(route, { recursive: true, force: true });
  // Next dev retains generated route validators after a temporary route is removed.
  await rm(resolve(".next/dev/types"), { recursive: true, force: true });
  await writeFile(resolve("next-env.d.ts"), nextEnvBefore);
  if (started) docker("down", "--volumes", "--remove-orphans");
}
