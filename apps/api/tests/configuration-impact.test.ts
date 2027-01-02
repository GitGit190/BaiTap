import { expect, it } from "vitest";
import type { Db } from "../src/database/schema";
import { legacyConfiguration } from "@colen/shared";
import { formWith } from "./forms";
import {
  configurationTargetImpact,
  IMPACT_TASK_LIMIT,
  usedTaskTypeIds,
  usedFieldIds,
  removedUsedFieldIds,
} from "../src/modules/configuration/configuration-impact";

it("protects fields referenced by forms, workflow and historical task values", () => {
  const config = legacyConfiguration();
  config.fields = ["form", "workflow", "historical", "unused"].map((id) => ({
    id, name: id, type: "text", options: [], defaultValue: null,
    required: false, readOnly: false, visibleWhen: null, requiredWhen: null,
  }));
  config.forms = [formWith("form")];
  config.types[0].workflow.transitions[0].requiredFieldIds = ["workflow"];
  const db = {
    projectTeams: [{ id: "pair", projectId: "project" }, { id: "other", projectId: "other" }],
    projectConfigurations: [{ projectId: "project", activeRevision: 1,
      revisions: [{ revision: 1, config }], draft: null }],
    tasks: [
      { projectTeamId: "pair", deletedAt: "2026-01-01", configured: { values: { historical: "old" } } },
      { projectTeamId: "other", configured: { values: { unrelated: "other" } } },
    ],
  } as unknown as Db;
  expect(usedFieldIds(db, "project").sort()).toEqual(["form", "historical", "workflow"]);
  expect(removedUsedFieldIds(db, "project", { ...config, fields: [] }).sort())
    .toEqual(["form", "historical", "workflow"]);
});

it("includes all project task types, including historical and deleted tasks", () => {
  const db = {
    projectTeams: [
      { id: "pair", projectId: "project" },
      { id: "other", projectId: "other" },
    ],
    tasks: [
      { projectTeamId: "pair" },
      {
        projectTeamId: "pair",
        sprintId: "closed",
        configured: { typeId: "bug" },
      },
      {
        projectTeamId: "pair",
        deletedAt: "2026-01-01",
        configured: { typeId: "request" },
      },
      { projectTeamId: "other", configured: { typeId: "other" } },
    ],
  } as unknown as Db;
  expect(usedTaskTypeIds(db, "project").sort()).toEqual([
    "bug",
    "request",
    "task",
  ]);
});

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
