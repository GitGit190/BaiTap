import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { buildApp } from "../src/app";
import { env } from "../src/config/env";
import type { SessionProfile } from "@colen/shared";
import { onTestFinished } from "vitest";
export async function fixture(save?: Parameters<typeof buildApp>[1]) {
  const dir = await mkdtemp(join(tmpdir(), "colen-test-"));
  const app = await buildApp(dir, save);
  onTestFinished(async () => {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  });
  return async (name: string) => {
    const origin = env.WEB_ORIGIN;
    const auth = await app.inject({
      url: "/api/v1/auth/login",
      method: "POST",
      headers: { origin },
      payload: { email: name + "@colen.test", password: "ColenDemo!24" },
    });
    const cookie = String(auth.headers["set-cookie"]).split(";")[0];
    const call = (
      method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
      url: string,
      payload?: object,
      version?: number,
    ) =>
      app.inject({
        method,
        url: "/api/v1" + url,
        payload,
        headers: {
          origin,
          cookie,
          ...(version !== undefined ? { "if-match": '"' + version + '"' } : {}),
        },
      });
    const upload = (url: string, name: string, payload: Buffer) =>
      app.inject({
        method: "POST",
        url: "/api/v1" + url,
        payload,
        headers: {
          origin,
          cookie,
          "content-type": "application/octet-stream",
          "x-file-name": encodeURIComponent(name),
        },
      });
    const profile = (await call("GET", "/auth/me")).json<SessionProfile>();
    const project = "/projects/" + profile.projects[0].id;
    const pair = project + "/teams/" + profile.projects[0].teams[0].teamId;
    return { call, upload, profile, project, pair, dir };
  };
}
