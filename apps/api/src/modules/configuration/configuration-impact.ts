import {
  builtinFieldIds,
  configurationIssues,
  customFieldIds,
  legacyConfiguration,
  referencedFieldIds,
  taskForm,
  workflowStatusIds,
  type TaskConfiguration,
  type TaskRecord,
} from "@colen/shared";
import type { Db } from "../../database/schema";
import { projectPairIds } from "../projects/projects.repository";
import { completedSprintIds } from "../sprints/sprints.repository";
import { configurationEntry, configurationFor } from "./configuration.service";

export const IMPACT_TASK_LIMIT = 20;

export function usedFieldIds(db: Db, projectId: string): string[] {
  const config = configurationEntry(db, projectId)?.draft ?? configurationFor(db, projectId);
  return fieldIdsInUse(db, projectId, config);
}

/** Fields the configuration refers to and fields that hold a value on a task. */
function fieldIdsInUse(db: Db, projectId: string, config: TaskConfiguration | null) {
  const ids = new Set(config ? referencedFieldIds(config) : []);
  for (const field of config?.fields ?? [])
    if (builtinFieldIds.includes(field.id)) ids.add(field.id);
  const pairs = projectPairIds(db, projectId);
  for (const task of db.tasks) {
    if (!pairs.has(task.projectTeamId)) continue;
    for (const [id, value] of Object.entries(task.configured?.values ?? {})) {
      if (value !== null && value !== "" && (!Array.isArray(value) || value.length)) ids.add(id);
    }
  }
  return [...ids];
}

export function removedUsedFieldIds(db: Db, projectId: string, next: TaskConfiguration) {
  const entry = configurationEntry(db, projectId);
  const existing = [...(configurationFor(db, projectId)?.fields ?? []), ...(entry?.draft?.fields ?? [])];
  const retained = new Set(next.fields.map((field) => field.id));
  const used = new Set([...builtinFieldIds, ...fieldIdsInUse(db, projectId, next)]);
  return [...new Set(existing.filter((field) => !retained.has(field.id) && used.has(field.id))
    .map((field) => field.id))];
}

const taskTypeId = (task: TaskRecord) => task.configured?.typeId ?? "task";
const taskStatusId = (task: TaskRecord) => task.configured?.statusId ?? task.status;

/** What applying the draft does to the tasks it changes. Closed sprints keep their revision. */
export function draftImpact(db: Db, projectId: string, draft: TaskConfiguration) {
  const pairs = projectPairIds(db, projectId);
  const closed = completedSprintIds(db);
  const tasks = db.tasks.filter(
    (task) =>
      pairs.has(task.projectTeamId) &&
      (!task.sprintId || !closed.has(task.sprintId)),
  );
  const types = new Map(draft.types.map((type) => [type.id, type]));
  const statuses = new Set(draft.statuses.map((status) => status.id));
  // Their type no longer uses their status, so no transition leads out of it.
  const stranded = tasks.filter((task) => {
    const type = types.get(taskTypeId(task));
    const statusId = taskStatusId(task);
    return !task.deletedAt && type && statuses.has(statusId) &&
      !workflowStatusIds(type.workflow).includes(statusId);
  });
  return {
    issues: configurationIssues(draft),
    taskCount: tasks.length,
    missingTypes: [...new Set(tasks.map(taskTypeId).filter((id) => !types.has(id)))],
    missingStatuses: [...new Set(tasks.map(taskStatusId).filter((id) => !statuses.has(id)))],
    strandedCount: stranded.length,
    strandedTasks: stranded
      .slice(0, IMPACT_TASK_LIMIT)
      .map(({ id, code, title }) => ({ id, code, title })),
  };
}

export function usedTaskTypeIds(db: Db, projectId: string): string[] {
  const pairs = projectPairIds(db, projectId);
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
  target: { kind: "type" | "form" | "field" | "status"; id: string },
) {
  const active = configurationFor(db, projectId) ?? legacyConfiguration();
  const draft = configurationEntry(db, projectId)?.draft;
  const forms = new Map(
    [...active.forms, ...(draft?.forms ?? [])]
      .filter((form) => {
        if (target.kind === "form") return form.id === target.id;
        if (target.kind === "type") return form.typeId === target.id;
        return (
          target.kind === "field" && customFieldIds(form).includes(target.id)
        );
      })
      .map((form) => [form.id, { formId: form.id, name: form.name }]),
  );
  const pairs = projectPairIds(db, projectId);
  const closed = completedSprintIds(db);
  const tasks = db.tasks.filter((task) => {
    if (!pairs.has(task.projectTeamId)) return false;
    if (task.sprintId && closed.has(task.sprintId)) return false;
    const typeId = task.configured?.typeId ?? "task";
    if (target.kind === "type") return typeId === target.id;
    if (target.kind === "status")
      return (task.configured?.statusId ?? task.status) === target.id;
    const formId = task.configured?.formId;
    return forms.has(taskForm(active, { typeId, formId }).id);
  });
  return {
    taskCount: tasks.length,
    tasks: tasks
      .slice(0, IMPACT_TASK_LIMIT)
      .map(({ id, code, title }) => ({ id, code, title })),
    forms: [...forms.values()],
  };
}
