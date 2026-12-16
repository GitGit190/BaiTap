import { it, expect } from "vitest";
import { fixture } from "./fixture";
import type { Sprint, TaskCard } from "@colen/shared";
it("T06 T26 rejects cross-team reads and prevents write permission bypass", async () => {
  const login = await fixture(),
    admin = await login("admin"),
    viewer = await login("viewer"),
    manager = await login("minh");
  const { pair, call, project, profile } = admin;
  const other = project + "/teams/" + profile.projects[0].teams[1].teamId;
  const hidden = (await call("GET", other + "/board")).json();
  const task = "/tasks/" + hidden.tasks[0].id;
  for (const path of [
    task,
    task + "/comments",
    task + "/history",
    other + "/board",
    other + "/backlog",
    other + "/sprints",
    other + "/sprints/" + hidden.sprints[0].id + "/report",
  ]) {
    const result = await manager.call("GET", path);
    expect(result.statusCode, path).toBe(404);
    expect(result.body).not.toContain(hidden.tasks[0].title);
  }
  const board = (await call("GET", pair + "/board")).json<{
    tasks: TaskCard[];
    sprints: Sprint[];
  }>();
  const item = board.tasks[0];
  const url = "/tasks/" + item.id;
  const assigneeId = manager.profile.user.id,
    sprintId = board.sprints[0].id;
  for (const [path, input] of [
    ["", { title: "Changed" }],
    ["/status", { status: "DONE" }],
    ["/assignee", { assigneeId }],
    ["/sprint", { sprintId }],
  ] as const) {
    expect(
      (await viewer.call("PATCH", url + path, input, item.version)).statusCode,
    ).toBe(403);
  }
  expect(
    (await viewer.call("DELETE", url, undefined, item.version)).statusCode,
  ).toBe(403);
  expect(
    (
      await viewer.call("POST", pair + "/tasks", {
        title: "New",
        assigneeId,
        sprintId,
      })
    ).statusCode,
  ).toBe(403);
  const member = await login("an");
  expect(
    (await member.call("PATCH", url, { sprintId }, item.version)).statusCode,
  ).toBe(400);
  expect(
    (await member.call("POST", pair + "/tasks", { title: "New", sprintId }))
      .statusCode,
  ).toBe(403);
  expect((await viewer.call("GET", url)).json()).toMatchObject({
    version: item.version,
    title: item.title,
  });
  expect(
    (await viewer.call("POST", url + "/comments", { body: "Read-only review" }))
      .statusCode,
  ).toBe(201);
}, 30000);
