import { it, expect } from "vitest";
import { taskFields, type TaskRecord } from "@colen/shared";
import type { Db } from "../../database/schema";
import { newTask, checkAssignment, record, checkSprint } from "./tasks.service";
import { filterTasks } from "./tasks.repository";
import { paginate, type Context } from "../../hooks/authorize";
const p = () => ({
  id: "p",
  key: "COL",
  name: "Colen",
  avatarId: "avatar-01",
  description: null,
  nextTaskNumber: 1,
  archivedAt: null,
});
const pair = { id: "one", projectId: "p", teamId: "web" };
const make = (fields: Partial<TaskRecord> = {}) => ({
  ...newTask(p(), pair.id, "user", new Date(0).toISOString(), {
    title: "Fix search",
  }),
  ...fields,
});
it("U07 rejects blank titles", () =>
  expect(taskFields.safeParse({ title: "  " }).success).toBe(false));
it("U08 defaults to an unassigned medium priority task in the backlog", () =>
  expect(make()).toMatchObject({
    status: "TODO",
    priority: "MEDIUM",
    assigneeId: null,
    sprintId: null,
  }));
it("U09 uses the project sequence across teams", () => {
  const project = p();
  expect(
    ["one", "two"].map(
      (t) => newTask(project, t, "u", "now", { title: "task" }).code,
    ),
  ).toEqual(["COL-1", "COL-2"]);
});
it("U10 rejects an assignee outside the team", () =>
  expect(() =>
    checkAssignment({ projectTeamMembers: [] } as unknown as Db, "one", "u"),
  ).toThrow("ASSIGNEE_OUTSIDE_TEAM"));
it("U11 records a single transition and advances the version", () => {
  const old = make(),
    task = make({ ...old, status: "IN_PROGRESS" });
  const ctx = {
    db: { revision: 1, taskEvents: [] },
    user: { id: "u" },
    allowed: [pair],
    audit: () => {},
  } as unknown as Context;
  record(ctx, task, old, "statusChanged");
  expect(task.version).toBe(2);
  expect(ctx.db.taskEvents).toHaveLength(1);
});
it("U12 trims search terms and ignores case", () =>
  expect(filterTasks([make()], [pair], { q: "  fIX " })).toHaveLength(1));
it("U13 combines all filters", () => {
  const a = make({ assigneeId: "u", sprintId: "s" });
  expect(
    filterTasks(
      [
        a,
        make(),
        make({ ...a, status: "DONE" }),
        make({ ...a, assigneeId: null }),
        make({ ...a, sprintId: null }),
      ],
      [pair],
      { teamId: "web", assigneeId: "u", status: "TODO", sprintId: "s" },
    ),
  ).toEqual([a]);
});
it("U14 scopes results before paginating", () => {
  const tasks = Array.from({ length: 28 }, (_, i) =>
    make({ projectTeamId: i < 25 ? "one" : "two" }),
  );
  const page = paginate(filterTasks(tasks, [pair], {}), {
    page: 2,
    pageSize: 20,
  });
  expect(page.items).toHaveLength(5);
  expect(page.meta.total).toBe(25);
});
it("U15 excludes deleted tasks from totals", () =>
  expect(filterTasks([make({ deletedAt: "now" })], [pair], {})).toHaveLength(
    0,
  ));
it("U16 restricts backlog to one project team", () =>
  expect(
    filterTasks(
      [make(), make({ sprintId: "x" }), make({ projectTeamId: "two" })],
      [pair],
      { sprintId: "backlog" },
    ),
  ).toHaveLength(1));
it("U17 rejects a sprint in another project team", () =>
  expect(() =>
    checkSprint(
      { sprints: [{ id: "s", projectTeamId: "two" }] } as unknown as Db,
      "one",
      "s",
    ),
  ).toThrow("SPRINT_OUTSIDE_TEAM"));
