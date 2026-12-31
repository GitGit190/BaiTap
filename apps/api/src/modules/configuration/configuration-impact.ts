import { legacyConfiguration } from "@colen/shared";
import type { Db } from "../../database/schema";
import { configurationFor } from "./configuration.service";

export const IMPACT_TASK_LIMIT = 20;

export function usedTaskTypeIds(db: Db, projectId: string): string[] {
  const pairs = new Set(
    db.projectTeams
      .filter((pair) => pair.projectId === projectId)
      .map((pair) => pair.id),
  );
  return [
    ...new Set(
      db.tasks
        .filter((task) => pairs.has(task.projectTeamId))
        .map((task) => task.configured?.typeId ?? "task"),
    ),
  ];
}

export function configurationTargetImpact(
  db: Db,
  projectId: string,
  target: { kind: "type" | "field" | "status"; id: string },
) {
  const active = configurationFor(db, projectId) ?? legacyConfiguration();
  const draft = db.projectConfigurations?.find(
    (entry) => entry.projectId === projectId,
  )?.draft;
  const types = [...active.types, ...(draft?.types ?? [])];
  const affectedTypes = new Set(
    types
      .filter((type) => {
        if (target.kind === "type") return type.id === target.id;
        if (target.kind === "status")
          return type.workflow.statusIds.includes(target.id);
        return type.form.some((group) =>
          group.rows.some((row) => row.includes(target.id)),
        );
      })
      .map((type) => type.id),
  );
  const pairs = new Set(
    db.projectTeams
      .filter((pair) => pair.projectId === projectId)
      .map((pair) => pair.id),
  );
  const closed = new Set(
    db.sprints
      .filter((sprint) => sprint.state === "COMPLETED")
      .map((sprint) => sprint.id),
  );
  const tasks = db.tasks.filter(
    (task) =>
      pairs.has(task.projectTeamId) &&
      (!task.sprintId || !closed.has(task.sprintId)) &&
      (affectedTypes.has(task.configured?.typeId ?? "task") ||
        (target.kind === "status" &&
          (task.configured?.statusId ?? task.status) === target.id)),
  );
  const forms = [
    ...new Map(
      types
        .filter((type) => affectedTypes.has(type.id))
        .map((type) => [type.id, { typeId: type.id, name: type.name }]),
    ).values(),
  ];
  return {
    taskCount: tasks.length,
    tasks: tasks
      .slice(0, IMPACT_TASK_LIMIT)
      .map(({ id, code, title }) => ({ id, code, title })),
    forms,
  };
}
