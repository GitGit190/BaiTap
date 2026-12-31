import { expect, it } from "vitest";
import type { Db } from "../src/database/schema";
import {
  configurationTargetImpact,
  IMPACT_TASK_LIMIT,
} from "../src/modules/configuration/configuration-impact";

it("limits the task list and excludes other projects and completed sprints", () => {
  const tasks = Array.from({ length: IMPACT_TASK_LIMIT + 2 }, (_, index) => ({
    id: String(index),
    code: "COL-" + index,
    title: "Task " + index,
    projectTeamId: "pair",
    sprintId: null,
    status: "TODO",
  }));
  const db = {
    projectTeams: [
      { id: "pair", projectId: "project" },
      { id: "other", projectId: "other" },
    ],
    sprints: [{ id: "closed", state: "COMPLETED" }],
    tasks: [
      ...tasks,
      { ...tasks[0], id: "closed-task", sprintId: "closed" },
      { ...tasks[0], id: "other-task", projectTeamId: "other" },
    ],
  } as unknown as Db;
  const result = configurationTargetImpact(db, "project", {
    kind: "type",
    id: "task",
  });
  expect(result.taskCount).toBe(tasks.length);
  expect(result.tasks).toHaveLength(IMPACT_TASK_LIMIT);
  expect(result.tasks.map((task) => task.id)).not.toContain("closed-task");
  expect(result.tasks.map((task) => task.id)).not.toContain("other-task");
});
