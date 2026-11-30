import { randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const project = `bride-m31-t05-${randomBytes(5).toString("hex")}`;
const password = randomBytes(24).toString("hex");
const port = 3405;
const output = resolve(process.argv[2] ?? ".local-storage/m3.1-t05");
const env = { ...process.env, M2_LOCAL_DB_PASSWORD: password, M2_LOCAL_PG_PORT: "0" };
const docker = (...args) => execFileSync("docker", ["compose", "-p", project, "-f", "compose.m2-local.yaml", ...args],
  { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let started = false; let server;
try {
  docker("up", "-d", "--wait"); started = true;
  const dbPort = Number(docker("port", "postgres", "5432").split(":").at(-1));
  const appEnv = { ...env, DATABASE_MODE: "local", DATABASE_EXPECTED_NAME: "bride_local",
    DATABASE_URL: `postgresql://bride_local:${password}@127.0.0.1:${dbPort}/bride_local`,
    BETTER_AUTH_URL: `http://127.0.0.1:${port}`, M1_T08_BASE_URL: `http://127.0.0.1:${port}`,
    M31_T05_EVIDENCE: output, M31_T05_DOCKER_PROJECT: project, M31_T05_DOCKER_PASSWORD: password };
  execFileSync(process.execPath, ["scripts/m2-migrate.mjs"], { env: appEnv, stdio: "inherit" });
  await mkdir(output, { recursive: true });
  execFileSync(process.execPath, ["scripts/m3.1-t03-erd.mjs", output], { env: appEnv, stdio: "inherit" });
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: appEnv, stdio: "ignore" });
  for (let attempt = 0; attempt < 120; attempt++) {
    try { const response = await fetch(`http://127.0.0.1:${port}/api/public/packages`); if (response.ok) break; } catch {}
    if (attempt === 119) throw new Error("Next server did not start");
    await new Promise((done) => setTimeout(done, 250));
  }
  execFileSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "tests/m3.1-t05.browser.spec.ts"],
    { env: appEnv, stdio: "inherit" });
  console.log(JSON.stringify({ status: "PASS", output }));
} finally { server?.kill(); if (started) docker("down", "--volumes", "--remove-orphans"); }
