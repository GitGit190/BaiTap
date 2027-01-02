import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  configurationSchema,
  configurationIssues,
  legacyConfiguration,
  compatibleStatus,
  taskForm,
  workflowStatusIds,
  fieldValuesSchema as valuesSchema,
} from "@colen/shared";
import { ensure, find, P, T, type Context, type Endpoint } from "../../hooks/authorize";
import { checkSprint, record, target } from "../tasks/tasks.service";
import {
  configurationEntry,
  configurationFor,
  ensureConfigurationEntry,
  publishConfiguration,
  changeValues,
  addConfigurationEvent,
  taskConfiguration,
  transitionTask,
} from "./configuration.service";
import {
  configurationTargetImpact, draftImpact, removedUsedFieldIds, usedFieldIds, usedTaskTypeIds,
} from "./configuration-impact";

const key = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
const mappingsSchema = z.strictObject({
  types: z.record(key, key).default({}),
  statuses: z.record(key, key).default({}),
});

export function configurationRoutes(route: Endpoint) {
  route("GET", P + "/configuration/impact/target", (ctx) => {
    ctx.admin();
    const project = ctx.project();
    const target = z
      .strictObject({
        kind: z.enum(["type", "form", "field", "status"]),
        id: key,
      })
      .parse(ctx.req.query);
    return configurationTargetImpact(ctx.db, project.id, target);
  });
  route("GET", P + "/configuration", (ctx) => {
    const project = ctx.project(ctx.params.projectId, "VIEW_TASK");
    const entry = configurationEntry(ctx.db, project.id);
    return {
      revision: entry?.activeRevision ?? null,
      config: configurationFor(ctx.db, project.id),
    };
  });
  const draftView = (ctx: Context, projectId: string) => {
    const entry = configurationEntry(ctx.db, projectId);
    const config =
      entry?.draft ?? configurationFor(ctx.db, projectId) ?? legacyConfiguration();
    return {
      version: entry?.version ?? 0,
      revision: entry?.activeRevision ?? null,
      config,
      hasDraft: !!entry?.draft,
      usedTypeIds: usedTaskTypeIds(ctx.db, projectId),
      usedFieldIds: usedFieldIds(ctx.db, projectId),
      issues: configurationIssues(config),
    };
  };
  route("GET", P + "/configuration/draft", (ctx) => {
    ctx.admin();
    return draftView(ctx, ctx.project().id);
  });
  route("PUT", P + "/configuration/draft", (ctx) => {
    ctx.admin();
    const project = ctx.project();
    const entry = ensureConfigurationEntry(ctx.db, project.id);
    ctx.version(entry);
    const config = configurationSchema.parse(ctx.req.body);
    ensure(!removedUsedFieldIds(ctx.db, project.id, config).length, 409, "FIELD_IN_USE");
    // Undoing every edit by hand leaves nothing to apply.
    const unchanged = isDeepStrictEqual(config, configurationFor(ctx.db, project.id));
    entry.draft = unchanged ? null : config;
    entry.version++;
    ctx.audit("configuration.draftSaved", project.id, null, {
      version: entry.version,
    });
    return draftView(ctx, project.id);
  });
  route("DELETE", P + "/configuration/draft", (ctx) => {
    ctx.admin();
    const project = ctx.project();
    const entry = find(configurationEntry(ctx.db, project.id));
    ctx.version(entry);
    find(entry.draft ?? undefined);
    entry.draft = null;
    entry.version++;
    ctx.audit("configuration.draftDiscarded", project.id, null, {
      version: entry.version,
    });
    return draftView(ctx, project.id);
  });
  route("GET", P + "/configuration/impact", (ctx) => {
    ctx.admin();
    const project = ctx.project();
    const entry = find(configurationEntry(ctx.db, project.id));
    return draftImpact(ctx.db, project.id, find(entry.draft ?? undefined));
  });
  route("POST", P + "/configuration/publish", (ctx) => {
    ctx.admin();
    ctx.project();
    const entry = find(
      configurationEntry(ctx.db, ctx.params.projectId),
    );
    ctx.version(entry);
    const config = find(entry.draft ?? undefined);
    ensure(!removedUsedFieldIds(ctx.db, ctx.params.projectId, config).length, 409, "FIELD_IN_USE");
    return publishConfiguration(
      ctx,
      config,
      mappingsSchema.parse(ctx.req.body ?? {}),
    );
  });
  route("PATCH", T + "/configured-values", (ctx) => {
    const task = target(ctx, "EDIT_TASK");
    ctx.version(task);
    ensure(task.configured, 409, "TASK_NOT_CONFIGURED");
    const before = structuredClone(task);
    changeValues(ctx, task, valuesSchema.parse(ctx.req.body));
    record(ctx, task, before, "customFieldsUpdated");
    return task;
  });
  route("PATCH", T + "/task-type", (ctx) => {
    const task = target(ctx, "EDIT_TASK");
    ctx.version(task);
    checkSprint(ctx.db, task.projectTeamId, task.sprintId);
    const { configured, config } = taskConfiguration(ctx, task);
    const body = z
      .strictObject({ typeId: key, values: valuesSchema.default({}) })
      .parse(ctx.req.body);
    const pair = find(ctx.db.projectTeams.find((item) => item.id === task.projectTeamId));
    const active = find(configurationFor(ctx.db, pair.projectId) ?? undefined);
    find(active.types.find((item) => item.id === body.typeId));
    const type = find(config.types.find((item) => item.id === body.typeId));
    const before = structuredClone(task);
    const keepsStatus = workflowStatusIds(type.workflow).includes(configured.statusId);
    const statusId = keepsStatus ? configured.statusId : type.workflow.initialStatusId;
    // The previous form belongs to the previous type.
    task.configured = { ...configured, typeId: type.id, formId: undefined, statusId };
    changeValues(ctx, task, body.values);
    if (!keepsStatus) {
      // The workflow of the new type has no way out of the current status.
      ensure(ctx.can(pair.projectId, "CHANGE_STATUS"));
      const statusOf = (id: string) => config.statuses.find((item) => item.id === id);
      const next = find(statusOf(statusId));
      task.status = compatibleStatus(next);
      addConfigurationEvent(
        ctx, task, "status", "status", statusOf(configured.statusId)?.name ?? null, next.name,
      );
    }
    addConfigurationEvent(
      ctx,
      task,
      "configuration",
      "type",
      config.types.find((item) => item.id === configured.typeId)?.name ?? configured.typeId,
      type.name,
    );
    record(ctx, task, before, "taskTypeChanged");
    return task;
  });
  route("GET", T + "/configuration", (ctx) => {
    const task = target(ctx);
    if (!task.configured) return null;
    const { configured, config } = taskConfiguration(ctx, task);
    const projectId = find(
      ctx.db.projectTeams.find((pair) => pair.id === task.projectTeamId),
    ).projectId;
    return {
      config,
      form: taskForm(config, configured),
      projectId,
      canAssign: ctx.can(projectId, "ASSIGN_TASK"),
    };
  });
  route("PATCH", T + "/transition", (ctx) => {
    const task = target(ctx, "CHANGE_STATUS");
    ctx.version(task);
    checkSprint(ctx.db, task.projectTeamId, task.sprintId);
    const body = z
      .strictObject({ statusId: key, values: valuesSchema.default({}) })
      .parse(ctx.req.body);
    const before = structuredClone(task);
    transitionTask(ctx, task, body.statusId, body.values);
    record(ctx, task, before, "statusChanged");
    return task;
  });
  route("GET", T + "/configuration-history", (ctx) => {
    const task = target(ctx);
    return (ctx.db.configurationEvents ?? [])
      .filter((event) => event.taskId === task.id)
      .map((event) => ({
        ...event,
        actor: find(ctx.db.users.find((user) => user.id === event.actorId))
          .displayName,
      }));
  });
}
