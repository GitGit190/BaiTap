import { expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildApp } from "../src/app";
import { env } from "../src/config/env";

it("serves health checks and normalizes unknown routes", async () => {
  const dir = await mkdtemp(join(tmpdir(), "colen-health-"));
  const app = await buildApp(dir);
  try {
    const health = await app.inject({
      url: "/api/v1/health?private=hidden",
      headers: { cookie: "test=hidden" },
    });
    expect(health.json()).toEqual({ status: "ok" });
    const missing = await app.inject({ url: "/api/v1/unknown" });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe("NOT_FOUND");
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("T02 T03 verifies origin, restores sessions across restart and revokes cookies", async () => {
  const dir = await mkdtemp(join(tmpdir(), "colen-session-"));
  let app = await buildApp(dir);
  try {
    const payload = { email: "minh@colen.test", password: "ColenDemo!24" };
    const origin = env.WEB_ORIGIN;
    const url = "/api/v1/auth/login";
    expect(
      (await app.inject({ url, method: "POST", payload })).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          url,
          method: "POST",
          payload: { ...payload, password: "wrong" },
          headers: { origin },
        })
      ).statusCode,
    ).toBe(401);
    const login = await app.inject({
      url,
      method: "POST",
      payload,
      headers: { origin },
    });
    expect(login.statusCode).toBe(200);
    expect(login.body).not.toContain("password");
    expect(login.headers["set-cookie"]).toContain("HttpOnly");
    const cookie = String(login.headers["set-cookie"]).split(";")[0];
    await app.close();
    app = await buildApp(dir);
    const profile = await app.inject({
      url: "/api/v1/auth/me",
      headers: { cookie },
    });
    expect(
      profile
        .json()
        .projects.map((p: { key: string; teams: unknown[] }) => [
          p.key,
          p.teams.length,
        ]),
    ).toEqual([
      ["COL", 1],
      ["PAY", 1],
      ["ATLAS", 2],
      ["PULSE", 1],
      ["ORBIT", 1],
    ]);
    expect(
      (
        await app.inject({
          url: "/api/v1/auth/logout",
          method: "POST",
          headers: { origin, cookie },
        })
      ).statusCode,
    ).toBe(204);
    expect(
      (await app.inject({ url: "/api/v1/auth/me", headers: { cookie } }))
        .statusCode,
    ).toBe(401);
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
