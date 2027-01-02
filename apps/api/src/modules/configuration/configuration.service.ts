import {
  activeRequiredIds,
  ASSIGNEE_FIELD_ID,
  compatibleStatus,
  canUseTransition,
  configurationIssues,
  enforcedRequiredIds,
  evaluateRule,
  fieldAccepts,
  fieldOnForm,
  emptyValues,
  customFieldIds,
  DUE_DATE_FIELD_ID,
  isEmptyValue,
  hiddenFieldIds,
  lockedFieldIds,
  PRIORITY_FIELD_ID,
  priority,
  sameValue,
  taskFields,
  taskForm,
  taskValues,
  withoutTaskFields,
  transitionForm,
  legacyConfiguration,
  validateFieldValues,
  type FieldValue,
  type TaskForm,
  type WorkflowTransition,
  type TaskConfiguration,
  type TaskRecord,
} from "@colen/shared";
import type { Db } from "../../database/schema";
import { AppError } from "../../errors/AppError";
import { ensure, find, type Context } from "../../hooks/authorize";
import { projectPairIds } from "../projects/projects.repository";
import { completedSprintIds } from "../sprints/sprints.repository";
import { checkAssignment, record } from "../tasks/tasks.service";

export const configurationEntry = (db: Db, projectId: string) =>
  db.projectConfigurations?.find((item) => item.projectId === projectId);

/** Returns the existing entry or stores an empty one for the project. */
export function ensureConfigurationEntry(db: Db, projectId: string) {
  const existing = configurationEntry(db, projectId);
  if (existing) return existing;
  const entry: NonNullable<Db["projectConfigurations"]>[number] = {
    projectId,
    version: 0,
    activeRevision: null,
    draft: null,
    revisions: [],
  };
  (db.projectConfigurations ??= []).push(entry);
  return entry;
}

export function configurationFor(db: Db, projectId: string, revision?: number) {
  const entry = configurationEntry(db, projectId);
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

function currentValues(form: TaskForm, values: Record<string, FieldValue>) {
  const ids = new Set(customFieldIds(form));
  return Object.fromEntries(
    Object.entries(values).filter(([key]) => ids.has(key)),
  );
}

/** Links uploaded files to the task and returns their names for the history. */
function attachFiles(ctx: Context, task: TaskRecord, value: FieldValue) {
  if (!Array.isArray(value)) return null;
  const pair = find(
    ctx.db.projectTeams.find((item) => item.id === task.projectTeamId),
  );
  return value.map((id) => {
    const file = ctx.db.attachments?.find((item) => item.id === id);
    ensure(
      file?.projectId === pair.projectId &&
        (file.taskId === task.id ||
          (file.taskId === null && file.uploaderId === ctx.user.id)),
      422,
      "INVALID_ATTACHMENT",
    );
    file.taskId = task.id;
    return file.name;
  });
}

const attachmentNames = (ctx: Context, value: FieldValue) =>
  Array.isArray(value)
    ? value.map(
        (id) => ctx.db.attachments?.find((item) => item.id === id)?.name ?? id,
      )
    : null;

const userName = (ctx: Context, value: FieldValue) =>
  ctx.db.users.find((user) => user.id === value)?.displayName ?? value;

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

/** Stores the built-in fields a task keeps itself. */
function writeTaskFields(
  ctx: Context,
  task: TaskRecord,
  values: Record<string, FieldValue>,
) {
  const assignee = values[ASSIGNEE_FIELD_ID];
  if (assignee !== undefined && !sameValue(assignee, task.assigneeId)) {
    const pair = find(ctx.db.projectTeams.find((item) => item.id === task.projectTeamId));
    ensure(ctx.can(pair.projectId, "ASSIGN_TASK"));
    task.assigneeId = taskFields.shape.assigneeId.parse(assignee) ?? null;
    checkAssignment(ctx.db, task.projectTeamId, task.assigneeId);
  }
  if (PRIORITY_FIELD_ID in values)
    task.priority = priority.parse(values[PRIORITY_FIELD_ID] ?? "MEDIUM");
  if (DUE_DATE_FIELD_ID in values)
    task.dueDate = taskFields.shape.dueDate.parse(values[DUE_DATE_FIELD_ID]) ?? null;
}

/** Changes built-in fields outside the form, which still decides what may change. */
export function changeTaskFields(
  ctx: Context,
  task: TaskRecord,
  changes: Record<string, FieldValue>,
) {
  if (task.configured) {
    const { configured, config } = taskConfiguration(ctx, task);
    const form = taskForm(config, configured);
    const before = taskValues(task);
    const after = { ...before, ...changes };
    const changed = Object.keys(changes).filter((id) => !sameValue(before[id], after[id]));
    const locked = lockedFieldIds(config, form, before);
    const required = activeRequiredIds(form, after);
    const errors = Object.fromEntries(
      changed.flatMap((id) => {
        if (locked.includes(id)) return [[id, "READ_ONLY_FIELD"]];
        return required.includes(id) && isEmptyValue(after[id]) ? [[id, "REQUIRED_FIELD"]] : [];
      }),
    );
    if (Object.keys(errors).length) throw new AppError(422, "INVALID_CUSTOM_FIELDS", errors);
    for (const id of changed) {
      const shown = (value: FieldValue) => id === ASSIGNEE_FIELD_ID ? userName(ctx, value) : value;
      const name = config.fields.find((field) => field.id === id)?.name ?? id;
      addConfigurationEvent(ctx, task, "field", name, shown(before[id]), shown(after[id]));
    }
  }
  writeTaskFields(ctx, task, changes);
}

/** Changes the values of an existing task, except the read-only ones. */
export function changeValues(
  ctx: Context,
  task: TaskRecord,
  incoming: Record<string, FieldValue>,
  required: string[] = [],
) {
  const { configured, config } = taskConfiguration(ctx, task);
  const current = taskValues(task);
  const changed = lockedFieldIds(
    config,
    taskForm(config, configured),
    current,
    required,
  ).filter(
    (id) => id in incoming && !sameValue(incoming[id], current[id]),
  );
  if (changed.length)
    throw new AppError(
      422,
      "INVALID_CUSTOM_FIELDS",
      Object.fromEntries(changed.map((id) => [id, "READ_ONLY_FIELD"])),
    );
  setValues(ctx, task, incoming, required);
}

export function setValues(
  ctx: Context,
  task: TaskRecord,
  incoming: Record<string, FieldValue>,
  required: string[] = [],
  /** What the task had before. Nothing for a new one. */
  current = taskValues(task),
) {
  const { configured, config } = taskConfiguration(ctx, task);
  const form = transitionForm(config, taskForm(config, configured), required);
  const previous = currentValues(form, current);
  const values = { ...emptyValues(form), ...previous, ...incoming };
  // A hidden field keeps what it had, so showing it again brings the value back.
  for (const id of hiddenFieldIds(form, values, required))
    values[id] = previous[id] ?? null;
  const errors = validateFieldValues(config, form, values, [
    ...required,
    ...enforcedRequiredIds(form, previous, values, required),
  ]);
  // A task keeps a choice its form no longer offers until somebody changes it.
  for (const field of config.fields)
    if (
      errors[field.id] === "INVALID_VALUE" &&
      sameValue(values[field.id], previous[field.id]) &&
      fieldAccepts({ ...field, options: [] }, values[field.id])
    )
      delete errors[field.id];
  ensure(!Object.keys(errors).length, 422, "INVALID_CUSTOM_FIELDS");
  for (const field of config.fields) {
    if (
      field.type === "userPicker" &&
      values[field.id] != null &&
      // Somebody who left the team stays until the field is changed.
      !sameValue(values[field.id], previous[field.id])
    )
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
    if (!(field.id in values)) continue;
    const before = previous[field.id] ?? null;
    const isFile = field.type === "attachment";
    addConfigurationEvent(
      ctx,
      task,
      "field",
      field.name,
      isFile ? attachmentNames(ctx, before) : field.type === "userPicker" ? userName(ctx, before) : before,
      isFile
        ? attachFiles(ctx, task, values[field.id])
        : field.type === "userPicker"
          ? userName(ctx, values[field.id])
          : values[field.id],
    );
  }
  writeTaskFields(ctx, task, values);
  task.configured = {
    ...configured,
    values: { ...configured.values, ...withoutTaskFields(values) },
  };
}

/** Whether the signed-in account may use a transition of the task's workflow. */
export const mayUseTransition = (
  ctx: Context,
  projectId: string,
  task: TaskRecord,
  edge: WorkflowTransition,
) =>
  ctx.can(projectId, "CHANGE_STATUS") &&
  canUseTransition(edge, task, {
    id: ctx.user.id,
    admin: ctx.user.role === "ADMIN",
    manager: ctx.db.projectMembers.some(
      (member) =>
        member.projectId === projectId &&
        member.userId === ctx.user.id &&
        member.preset === "MANAGER",
    ),
  });

export function transitionTask(
  ctx: Context,
  task: TaskRecord,
  statusId: string,
  values: Record<string, FieldValue>,
) {
  const { configured, config, type } = taskConfiguration(ctx, task);
  const pair = find(
    ctx.db.projectTeams.find((item) => item.id === task.projectTeamId),
  );
  const edge = find(
    type.workflow.transitions.find(
      (item) => item.from === configured.statusId && item.to === statusId,
    ),
  );
  ensure(mayUseTransition(ctx, pair.projectId, task, edge));
  const merged = { ...taskValues(task), ...values };
  ensure(evaluateRule(edge.condition, merged), 422, "TRANSITION_CONDITION");
  const before = find(
    config.statuses.find((item) => item.id === configured.statusId),
  );
  const after = find(config.statuses.find((item) => item.id === statusId));
  changeValues(ctx, task, values, edge.requiredFieldIds);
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
  const entry = ensureConfigurationEntry(ctx.db, project.id);
  const previousVersion = entry.version;
  if (!entry.activeRevision && !entry.revisions.length)
    entry.revisions.push({
      revision: 1,
      config: legacyConfiguration(),
      at: ctx.now,
      actorId: ctx.user.id,
    });
  const revision =
    Math.max(...entry.revisions.map((item) => item.revision)) + 1;
  const pairs = projectPairIds(ctx.db, project.id);
  const closedSprints = completedSprintIds(ctx.db);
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
    if (task.sprintId && closedSprints.has(task.sprintId)) {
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
    const formId = config.forms.find(
      (item) => item.id === current.formId && item.typeId === typeId,
    )?.id;
    const form = taskForm(config, { typeId, formId });
    const oldConfig = entry.revisions.find(
      (item) => item.revision === current.revision,
    )?.config;
    const sameForm = oldConfig && taskForm(oldConfig, current).id === form.id;
    const onForm = new Set(customFieldIds(form));
    const values = {
      ...withoutTaskFields(emptyValues(form)),
      ...current.values,
    };
    for (const field of config.fields)
      if (field.id in values)
        ensure(
          // Options only bind a task that stays on its form.
          fieldAccepts(
            sameForm && onForm.has(field.id)
              ? fieldOnForm(form, field)
              : { ...field, options: [] },
            values[field.id],
          ),
          409,
          "CONFIGURATION_VALUE_CONFLICT",
        );
    task.configured = {
      typeId,
      ...(formId ? { formId } : {}),
      statusId,
      revision,
      values,
    };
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
    { version: previousVersion },
    { version: entry.version, revision },
  );
  return entry;
}
