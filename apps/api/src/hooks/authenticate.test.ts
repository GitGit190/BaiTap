import { expect, it } from "vitest";
import type { Db } from "../database/schema";
import { requireUser } from "./authenticate";
const db = {
  users: [{ id: "alice" }],
  sessions: [
    { userId: "alice", tokenHash: "hash", expiresAt: "2026-03-01T10:00:00Z" },
  ],
} as unknown as Db;
it("U02 resolves an active session after a reload", () => {
  expect(requireUser(db, "hash", 0).id).toBe("alice");
  expect(() =>
    requireUser(db, "hash", Date.parse("2026-03-01T10:00:00Z")),
  ).toThrow("UNAUTHORIZED");
});
it("U03 rejects a revoked session", () => {
  const copy = structuredClone(db);
  copy.sessions[0].revokedAt = new Date(0).toISOString();
  expect(() => requireUser(copy, "hash", 1)).toThrow("UNAUTHORIZED");
});
