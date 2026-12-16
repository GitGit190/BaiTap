import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
const project = "colen-smoke-" + randomUUID();
const port = Number(process.env.PORT || 3000);
const apiPort = Number(process.env.API_PORT || 4000);
const address = "http://127.0.0.1:" + port;
const data = await mkdtemp(join(tmpdir(), "colen-smoke-"));
const processes = [];
async function start() {
  for (const [entry, cwd] of [
    ["dist/server.js", "apps/api"],
    ["../../node_modules/next/dist/bin/next", "apps/web"],
  ]) {
    const web = cwd === "apps/web";
    const child = spawn(
      process.execPath,
      [entry, ...(web ? ["start", "-H", "127.0.0.1"] : [])],
      {
        cwd,
        windowsHide: true,
        stdio: "inherit",
        env: {
          ...process.env,
          HOST: "127.0.0.1",
          API_PORT: String(apiPort),
          PORT: String(port),
          WEB_ORIGIN: address,
          DATA_DIR: data,
          NODE_ENV: "production",
          LOG_LEVEL: "error",
          NEXT_TELEMETRY_DISABLED: "1",
        },
      },
    );
    processes.push(child);
  }
  await waitForHealth("http://127.0.0.1:" + apiPort);
  await waitForHealth(address);
}
async function waitForHealth(base) {
  for (let i = 0; i < 90; i++) {
    if (processes.some((p) => p.exitCode !== null))
      throw Error("Service stopped early");
    try {
      const health = await fetch(base + "/api/v1/health", {
        headers: { connection: "close" },
        signal: AbortSignal.timeout(4000),
      });
      if (health.ok && (await health.json()).status === "ok") return;
      if (i === 15) console.error("Health status", health.status);
    } catch (error) {
      if (i === 15) console.error(error);
    }
    await delay(500);
  }
  throw Error("Health check timed out for " + base);
}
async function stop() {
  await Promise.all(
    processes.splice(0).map(async (child) => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const exit = once(child, "exit");
      child.kill();
      await exit;
    }),
  );
}
let cookie = "";
async function request(path, body) {
  const response = await fetch(address + "/api/v1" + path, {
    method: body ? "POST" : "GET",
    headers: {
      origin: address,
      cookie,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  assert(response.ok, path + " " + response.status);
  if (path === "/auth/login")
    cookie = response.headers.get("set-cookie").split(";")[0];
  return response.json();
}
for (const checkedPort of [port, apiPort]) {
  const server = createServer();
  server.listen(checkedPort, "127.0.0.1");
  await once(server, "listening");
  server.close();
  await once(server, "close");
}
try {
  await start();
  await request("/auth/login", {
    email: "admin@colen.test",
    password: "ColenDemo!24",
  });
  const { projects } = await request("/auth/me");
  const p = projects[0];
  const task = await request(
    "/projects/" + p.id + "/teams/" + p.teams[0].teamId + "/tasks",
    { title: project },
  );
  const path = "/tasks/" + task.id;
  await request(path + "/comments", { body: "Persistence check" });
  await stop();
  await start();
  assert.equal((await request(path)).title, project);
  assert.equal(
    (await request(path + "/comments"))[0].body,
    "Persistence check",
  );
  assert.equal((await request(path + "/history"))[0].to, "TODO");
  if (process.argv.includes("--browser")) {
    const { chromium } = await import("@playwright/test");
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(address + "/login");
      await page
        .getByRole("button", { name: "Quản trị viên", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Đăng nhập", exact: true })
        .click();
      await page.getByRole("link", { name: p.name, exact: true }).click();
      const search = page.getByRole("searchbox");
      await search.fill(task.code);
      await search.press("Enter");
      await page.locator(".task-link").filter({ hasText: project }).click();
      await page
        .getByRole("dialog")
        .getByText("Persistence check", { exact: true })
        .waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Đăng xuất" }).click();
      await page.getByRole("button", { name: "Đăng nhập" }).waitFor();
      console.log(
        "Passed browser sign-in and reopened the persisted task and comment.",
      );
    } finally {
      await browser.close();
    }
  }
  console.log(
    "Passed health, session, task, comment and history checks across restart.",
  );
} finally {
  await stop();
}
