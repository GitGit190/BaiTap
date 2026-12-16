import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
const docker = process.argv.includes("--docker");
const project = "colen-smoke-" + randomUUID();
const address = "http://127.0.0.1:3000";
const origin = "http://localhost:3000";
const data = await mkdtemp(join(tmpdir(), "colen-smoke-"));
const processes = [];
function compose(...args) {
  execFileSync("docker", ["compose", "-p", project, ...args], {
    stdio: "inherit",
  });
}
async function start(first) {
  if (docker) compose("up", "-d", ...(first ? ["--build"] : []));
  else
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
            API_PORT: "4000",
            PORT: "3000",
            WEB_ORIGIN: origin,
            DATA_DIR: data,
            NODE_ENV: "production",
            LOG_LEVEL: "error",
            NEXT_TELEMETRY_DISABLED: "1",
          },
        },
      );
      processes.push(child);
    }
  if (!docker) await waitForHealth("http://127.0.0.1:4000");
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
async function stop(final) {
  if (docker) compose("down", ...(final ? ["--volumes"] : []));
  else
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
      origin,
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
if (docker)
  execFileSync("docker", ["compose", "version"], { stdio: "inherit" });
for (const port of [3000, 4000]) {
  const server = createServer();
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  server.close();
  await once(server, "close");
}
try {
  await start(true);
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
  await stop(false);
  await start(false);
  assert.equal((await request(path)).title, project);
  assert.equal(
    (await request(path + "/comments"))[0].body,
    "Persistence check",
  );
  assert.equal((await request(path + "/history"))[0].to, "TODO");
  console.log(
    "Passed health, session, task, comment and history checks across restart.",
  );
} finally {
  await stop(true);
}
