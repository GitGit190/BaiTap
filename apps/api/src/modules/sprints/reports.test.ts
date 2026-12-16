import { expect, it } from "vitest";
import type { Sprint, TaskRecord } from "@colen/shared";
import type { TaskEvent } from "../../database/schema";
import { assertCanStart, dailyDone, unfinished, progress } from "./reports";
const sprint = {
  id: "s",
  state: "ACTIVE",
  projectTeamId: "team",
  startedAt: "2026-12-01T10:00:00.000Z",
} as Sprint;
it("U18 prevents a second active sprint in the same scope", () => {
  expect(() =>
    assertCanStart({ ...sprint, state: "PLANNED" }, [sprint]),
  ).toThrow("ACTIVE_SPRINT_EXISTS");
});
it("U19 only returns unfinished tasks", () => {
  const tasks = [
    { sprintId: "s", status: "DONE" },
    { sprintId: "s", status: "IN_PROGRESS" },
  ] as TaskRecord[];
  expect(unfinished(tasks, "s")).toEqual([tasks[1]]);
});
it("U20 snapshots the original denominator", () =>
  expect(progress(8, 12)).toEqual({ done: 8, total: 12, percent: 67 }));
it("U21 counts net changes across the Vietnam midnight boundary", () => {
  const done = {
    sprintId: "s",
    status: "DONE" as const,
    deleted: false,
    projectTeamId: "team",
  };
  const events: TaskEvent[] = ["a", "b", "c", "d"].map((taskId, i) => ({
    taskId,
    actorId: "user",
    at: i === 3 ? "2026-12-01T17:00:00.000Z" : "2026-12-01T16:59:59.999Z",
    seq: i,
    revision: 1,
    kind: "created",
    before: null,
    after: done,
  }));
  events.push({
    ...events[3],
    taskId: "a",
    seq: 5,
    before: done,
    after: { ...done, status: "TODO" },
  });
  events.push({
    ...events[0],
    taskId: "b",
    at: "2026-12-04T09:00:00.000Z",
    before: done,
    after: { ...done, sprintId: null },
  });
  expect(
    dailyDone(sprint, events, "2026-12-04T09:00:00.000Z").map((d) => d.done),
  ).toEqual([3, 3, 3, 2]);
});
it("U25 defines progress for empty sprints", () =>
  expect(progress(0, 0).percent).toBe(0));
