import { it, expect } from "vitest";
import type { UserCompletionReport, UserDetail } from "@colen/shared";
import type { Db, TaskEvent } from "../src/database/schema";
import { completionReport } from "../src/modules/users/user-detail.routes";
import { fixture } from "./fixture";

it("attributes the first Done to its historic assignee in Hanoi calendar buckets", () => {
  const state = { projectTeamId: "pair", sprintId: null, deleted: false };
  const done = (
    taskId: string,
    at: string,
    assigneeId?: string,
  ): TaskEvent => ({
    taskId,
    at,
    assigneeId,
    actorId: "admin",
    kind: "statusChanged",
    revision: 0,
    seq: 0,
    before: { ...state, status: "IN_PROGRESS" },
    after: { ...state, status: "DONE" },
  });
  const db: Pick<Db, "auditLogs" | "taskEvents"> = {
    auditLogs: [
      {
        id: "audit",
        actorId: "admin",
        projectId: null,
        projectTeamId: null,
        action: "task.created",
        before: null,
        requestId: "req-test",
        entityId: "legacy-known",
        entityType: "task",
        at: "2026-01-01T00:00:00.000Z",
        after: { assigneeId: "91919191-9191-4191-8191-919191919191" },
      },
    ],
    taskEvents: [
      done("legacy-known", "2026-01-31T17:00:00.000Z"),
      done("legacy-unknown", "2026-02-01T05:00:00.000Z"),
      done("known", "2026-02-01T17:15:00.000Z", "member"),
      done("known", "2026-02-03T03:00:00.000Z", "other"),
      done("known", "2026-03-03T03:00:00.000Z", "member"),
    ],
  };
  const weekly = completionReport(db, "member", "week", "2026-02-04");
  expect(weekly.start).toBe("2026-02-02");
  expect(weekly.next).toBe("2026-02-09");
  expect(weekly.points).toHaveLength(7);
  expect(weekly.points[0]).toEqual({ date: "2026-02-02", done: 1 });
  const monthly = completionReport(
    db,
    "91919191-9191-4191-8191-919191919191",
    "month",
    "2026-02-10",
  );
  expect(monthly.points).toHaveLength(28);
  expect(monthly.points[0]).toEqual({ date: "2026-02-01", done: 1 });
  const annual = completionReport(db, "member", "year", "2026-09-01");
  expect(annual.points).toHaveLength(12);
  expect(annual.points[1]).toEqual({ date: "2026-02-01", done: 1 });
  expect(
    completionReport(db, "other", "year", "2026-01-01").points.every(
      (point) => point.done === 0,
    ),
  ).toBe(true);
});

it("returns admin-only user details and does not credit the actor completing another user's task", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const member = await login("minh");
  const userId = member.profile.user.id;
  const path = `/users/${userId}`;
  expect((await member.call("GET", path)).statusCode).toBe(403);
  expect(
    (await member.call("GET", path + "/completion-report")).statusCode,
  ).toBe(403);
  const before = await admin.call("GET", path);
  expect(before.statusCode).toBe(200);
  expect(before.json<UserDetail>().teams.length).toBeGreaterThan(0);
  expect(before.json<UserDetail>().projects.length).toBeGreaterThan(0);
  expect(before.body).not.toMatch(/passwordHash|tokenHash|sessions/);

  const pair = member.profile.projects[0].teams[0];
  const create = await admin.call(
    "POST",
    `/projects/${pair.projectId}/teams/${pair.teamId}/tasks`,
    {
      title: "User report example",
      assigneeId: userId,
    },
  );
  expect(create.statusCode).toBe(201);
  const task = create.json<{ id: string; version: number }>();
  const url = `/tasks/${task.id}/status`;
  const reportPath = path + "/completion-report?period=year";
  const count = async () =>
    (await admin.call("GET", reportPath))
      .json<UserCompletionReport>()
      .points.reduce((total, point) => total + point.done, 0);
  const baseline = await count();
  const done = await admin.call("PATCH", url, { status: "DONE" }, task.version);
  expect(done.statusCode).toBe(200);
  const reopened = await admin.call(
    "PATCH",
    url,
    { status: "IN_PROGRESS" },
    done.json().version,
  );
  expect(reopened.statusCode).toBe(200);
  expect(
    (
      await admin.call(
        "PATCH",
        url,
        { status: "DONE" },
        reopened.json().version,
      )
    ).statusCode,
  ).toBe(200);
  expect(await count()).toBe(baseline + 1);
  const detail = (await admin.call("GET", path)).json<UserDetail>();
  expect(detail.history.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: task.id, status: "DONE" }),
    ]),
  );
  expect(
    (await admin.call("GET", path + "/completion-report?period=quarter"))
      .statusCode,
  ).toBe(400);
}, 30000);
