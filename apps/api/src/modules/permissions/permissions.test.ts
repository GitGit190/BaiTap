import { it, expect } from "vitest";
import { presets } from "@colen/shared";
import { checkDelegation } from "./permissions.service";
import { visiblePairs } from "../auth/auth.repository";
import type { Db } from "../../database/schema";
it("U04 base members can edit but cannot delete by default", () => {
  expect(presets.BASE_MEMBER).toContain("EDIT_TASK");
  expect(presets.BASE_MEMBER).not.toContain("DELETE_TASK");
});
it("U05 team membership alone does not grant project team access", () => {
  const db = {
    projectTeams: [{ id: "a" }],
    projectTeamMembers: [],
    teamMembers: [{ userId: "u" }],
  } as unknown as Db;
  expect(
    visiblePairs(db, {
      role: "MEMBER",
      id: "u",
      displayName: "User",
      email: "a@test.org",
      disabledAt: null,
    }),
  ).toEqual([]);
});
it("U06 managers cannot delegate permission management", () => {
  const base = {
    projectId: "p",
    userId: "u",
    version: 1,
    preset: "BASE_MEMBER" as const,
    permissions: presets.BASE_MEMBER,
  };
  expect(() =>
    checkDelegation(
      { ...base, userId: "m", preset: "MANAGER", permissions: presets.MANAGER },
      base,
      { ...base, permissions: ["MANAGE_PERMISSIONS"] },
    ),
  ).toThrow("FORBIDDEN");
});
