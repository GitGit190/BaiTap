import { expect, it } from "vitest";
import { buildApp } from "../src/app";

it("serves health checks and normalizes unknown routes", async () => {
  const app = buildApp();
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
  }
});
