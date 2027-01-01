import {
  compatibleStatus,
  configurationIssues,
  evaluateRule,
  fieldAccepts,
  formDefaults,
  transitionFormType,
  legacyConfiguration,
  validateFieldValues,
  type ConfigTaskType,
  type FieldValue,
  type TaskConfiguration,
  type TaskRecord,
} from "@colen/shared";
import type { Db } from "../../database/schema";
import { ensure, find, type Context } from "../../hooks/authorize";
import { record } from "../tasks/tasks.service";

export function configurationFor(db: Db, projectId: string, revision?: number) {
  const entry = db.projectConfigurations?.find(
    (item) => item.projectId === projectId,
  );
  const selected = revision ?? entry?.activeRevision;
  return selected
    ? (entry?.revisions.find((item) => item.revision === selected)?.config ??
        null)
    : null;
}

export function taskConfiguration(ctx: Context, task: TaskRecord) {
  const pair = find(
    ctx.db.projectTeams.find((item) => item.id === task.projectTeamId),
  );
  const configured = find(task.configured);
  const config = find(
    configurationFor(ctx.db, pair.projectId, configured.revision) ?? undefined,
  );
  const type = find(config.types.find((item) => item.id === configured.typeId));
  return { configured, config, type };
}

export function checkValues(
  config: TaskConfiguration,
  type: ConfigTaskType,
  values: Record<string, FieldValue>,
  previous: Record<string, FieldValue>,
  required: string[] = [],
) {
  const errors = validateFieldValues(config, type, values, previous, required);
  ensure(!Object.keys(errors).length, 422, "INVALID_CUSTOM_FIELDS");
}

function currentValues(
  config: TaskConfiguration,
  type: ConfigTaskType,
  values: Record<string, FieldValue>,
) {
  const ids = new Set(type.form.flatMap((group) => group.rows.flat()));
  return Object.fromEntries(
    Object.entries(values).filter(([key]) => ids.has(key)),
  );
}

export function addConfigurationEvent(
  ctx: Context,
  task: TaskRecord,
  kind: "field" | "status" | "configuration",
  key: string,
  before: FieldValue,
  after: FieldValue,
) {
  if (kind !== "status" && JSON.stringify(before) === JSON.stringify(after))
    return;
  (ctx.db.configurationEvents ??= []).push({
    taskId: task.id,
    actorId: ctx.user.id,
    at: ctx.now,
    revision: ctx.db.revision,
    kind,
    change: { attribute: key, before, after },
  });
}

export function setValues(
  ctx: Context,
  task: TaskRecord,
  incoming: Record<string, FieldValue>,
  required: string[] = [],
) {
  const { configured, config, type } = taskConfiguration(ctx, task);
  const formType = transitionFormType(type, required);
  const previous = currentValues(config, formType, configured.values);
  const values = { ...formDefaults(config, formType), ...previous, ...incoming };
  checkValues(config, formType, values, previous, required);
  for (const field of config.fields) {
    if (field.type === "userPicker" && values[field.id] != null)
      ensure(
        ctx.db.projectTeamMembers.some(
          (m) =>
            m.projectTeamId === task.projectTeamId &&
            m.userId === values[field.id],
        ) &&
          ctx.db.users.some((u) => u.id === values[field.id] && !u.disabledAt),
        422,
        "INVALID_FIELD_USER",
      );
    if (field.id in values)
      addConfigurationEvent(
        ctx,
        task,
        "field",
        field.name,
        previous[field.id] ?? null,
        values[field.id],
      );
  }
  task.configured = {
    ...configured,
    values: { ...configured.values, ...values },
  };
}

export function transitionTask(
  ctx: Context,
  task: TaskRecord,
  statusId: string,
  values: Record<string, FieldValue>,
) {
  const { configured, config } = taskConfiguration(ctx, task);
  const edge = find(
    config.workflow.transitions.find(
      (item) => item.from === configured.statusId && item.to === statusId,
    ),
  );
  ensure(
    edge.actor === "member" ||
      (edge.actor === "assignee" ? task.assigneeId : task.reporterId) ===
        ctx.user.id,
  );
  const merged = { ...configured.values, ...values };
  ensure(evaluateRule(edge.condition, merged), 422, "TRANSITION_CONDITION");
  const before = find(
    config.statuses.find((item) => item.id === configured.statusId),
  );
  const after = find(config.statuses.find((item) => item.id === statusId));
  setValues(ctx, task, values, edge.requiredFieldIds);
  task.configured = { ...task.configured!, statusId };
  task.status = compatibleStatus(after);
  addConfigurationEvent(ctx, task, "status", "status", before.name, after.name);
}

export function publishConfiguration(
  ctx: Context,
  config: TaskConfiguration,
  mappings: { types: Record<string, string>; statuses: Record<string, string> },
) {
  const project = ctx.project();
  ensure(!configurationIssues(config).length, 422, "INVALID_CONFIGURATION");
  const entries = (ctx.db.projectConfigurations ??= []);
  let entry = entries.find((item) => item.projectId === project.id);
  if (!entry) {
    entry = {
      projectId: project.id,
      version: 0,
      activeRevision: null,
      draft: null,
      revisions: [],
    };
    entries.push(entry);
  }
  const previous = structuredClone(entry);
  if (!entry.activeRevision && !entry.revisions.length)
    entry.revisions.push({
      revision: 1,
      config: legacyConfiguration(),
      at: ctx.now,
      actorId: ctx.user.id,
    });
  const revision =
    Math.max(...entry.revisions.map((item) => item.revision)) + 1;
  const pairs = new Set(
    ctx.db.projectTeams
      .filter((pair) => pair.projectId === project.id)
      .map((pair) => pair.id),
  );
  entry.revisions.push({
    revision,
    config: structuredClone(config),
    at: ctx.now,
    actorId: ctx.user.id,
  });
  for (const task of ctx.db.tasks.filter((item) =>
    pairs.has(item.projectTeamId),
  )) {
    const old = structuredClone(task);
    const current = task.configured ?? {
      typeId: "task",
      statusId: task.status,
      revision: 1,
      values: {},
    };
    const closed = ctx.db.sprints.some(
      (s) => s.id === task.sprintId && s.state === "COMPLETED",
    );
    if (closed) {
      if (!task.configured) task.configured = current;
      continue;
    }
    const typeId = mappings.types[current.typeId] ?? current.typeId;
    const statusId = mappings.statuses[current.statusId] ?? current.statusId;
    const type = config.types.find((item) => item.id === typeId);
    const status = config.statuses.find((item) => item.id === statusId);
    ensure(
      type && status,
      409,
      "CONFIGURATION_MAPPING_REQUIRED",
    );
    const values = { ...formDefaults(config, type), ...current.values };
    for (const field of config.fields)
      if (field.id in values)
        ensure(
          fieldAccepts(field, values[field.id]),
          409,
          "CONFIGURATION_VALUE_CONFLICT",
        );
    task.configured = { typeId, statusId, revision, values };
    task.status = compatibleStatus(status);
    addConfigurationEvent(
      ctx,
      task,
      "configuration",
      "revision",
      current.revision,
      revision,
    );
    record(ctx, task, old, "configurationApplied");
  }
  entry.activeRevision = revision;
  entry.draft = null;
  entry.version++;
  ctx.audit(
    "configuration.published",
    project.id,
    { version: previous.version },
    { version: entry.version, revision },
  );
  return entry;
}
