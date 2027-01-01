import { z } from "zod";
import {
  configurationSchema,
  configurationIssues,
  legacyConfiguration,
  fieldValuesSchema as valuesSchema,
} from "@colen/shared";
import { ensure, find, P, T, type Endpoint } from "../../hooks/authorize";
import { record, checkSprint } from "../tasks/tasks.service";
import {
  configurationFor,
  publishConfiguration,
  setValues,
  addConfigurationEvent,
  taskConfiguration,
  transitionTask,
} from "./configuration.service";
import { target } from "../tasks/tasks.service";
import {
  configurationTargetImpact, removedUsedFieldIds, usedFieldIds, usedTaskTypeIds,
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
        kind: z.enum(["type", "field", "status"]),
        id: key,
      })
      .parse(ctx.req.query);
    return configurationTargetImpact(ctx.db, project.id, target);
  });
  route("GET", P + "/configuration", (ctx) => {
    const project = ctx.project(ctx.params.projectId, "VIEW_TASK");
    const entry = ctx.db.projectConfigurations?.find(
      (item) => item.projectId === project.id,
    );
    return {
      revision: entry?.activeRevision ?? null,
      config: configurationFor(ctx.db, project.id),
    };
  });
  route("GET", P + "/configuration/draft", (ctx) => {
    ctx.admin();
    const project = ctx.project();
    const entry = ctx.db.projectConfigurations?.find(
      (item) => item.projectId === project.id,
    );
    return {
      version: entry?.version ?? 0,
      revision: entry?.activeRevision ?? null,
      config:
        entry?.draft ??
        configurationFor(ctx.db, project.id) ??
        legacyConfiguration(),
      hasDraft: !!entry?.draft,
      usedTypeIds: usedTaskTypeIds(ctx.db, project.id),
      usedFieldIds: usedFieldIds(ctx.db, project.id),
    };
  });
  route("PUT", P + "/configuration/draft", (ctx) => {
    ctx.admin();
    const project = ctx.project();
    const entries = (ctx.db.projectConfigurations ??= []);
    let entry = entries.find((item) => item.projectId === project.id);
    ctx.version(entry ?? { version: 0 });
    const config = configurationSchema.parse(ctx.req.body);
    ensure(!removedUsedFieldIds(ctx.db, project.id, config).length, 409, "FIELD_IN_USE");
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
    entry.draft = config;
    entry.version++;
    ctx.audit("configuration.draftSaved", project.id, null, {
      version: entry.version,
    });
    return {
      version: entry.version,
      revision: entry.activeRevision,
      config,
      hasDraft: true,
      usedTypeIds: usedTaskTypeIds(ctx.db, project.id),
      usedFieldIds: usedFieldIds(ctx.db, project.id),
      issues: configurationIssues(config),
    };
  });
  route("GET", P + "/configuration/impact", (ctx) => {
    ctx.admin();
    const project = ctx.project();
    const entry = find(
      ctx.db.projectConfigurations?.find(
        (item) => item.projectId === project.id,
      ),
    );
    const draft = find(entry.draft ?? undefined);
    const pairs = new Set(
      ctx.db.projectTeams
        .filter((pair) => pair.projectId === project.id)
        .map((pair) => pair.id),
    );
    const closedSprints = new Set(
      ctx.db.sprints
        .filter((sprint) => sprint.state === "COMPLETED")
        .map((sprint) => sprint.id),
    );
    const tasks = ctx.db.tasks.filter(
      (task) =>
        pairs.has(task.projectTeamId) &&
        (!task.sprintId || !closedSprints.has(task.sprintId)),
    );
    return {
      issues: configurationIssues(draft),
      taskCount: tasks.length,
      missingTypes: [
        ...new Set(
          tasks
            .filter(
              (task) =>
                !draft.types.some(
                  (type) => type.id === (task.configured?.typeId ?? "task"),
                ),
            )
            .map((task) => task.configured?.typeId ?? "task"),
        ),
      ],
      missingStatuses: [
        ...new Set(
          tasks
            .filter((task) => {
              return !draft.statuses.some(
                (status) => status.id === (task.configured?.statusId ?? task.status),
              );
            })
            .map((task) => task.configured?.statusId ?? task.status),
        ),
      ],
    };
  });
  route("POST", P + "/configuration/publish", (ctx) => {
    ctx.admin();
    ctx.project();
    const entry = find(
      ctx.db.projectConfigurations?.find(
        (item) => item.projectId === ctx.params.projectId,
      ),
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
    setValues(ctx, task, valuesSchema.parse(ctx.req.body));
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
    task.configured = { ...configured, typeId: type.id };
    setValues(ctx, task, body.values);
    addConfigurationEvent(
      ctx,
      task,
      "configuration",
      "type",
      configured.typeId,
      type.id,
    );
    record(ctx, task, before, "taskTypeChanged");
    return task;
  });
  route("GET", T + "/configuration", (ctx) => {
    const task = target(ctx);
    if (!task.configured) return null;
    const { config, type } = taskConfiguration(ctx, task);
    const projectId = find(
      ctx.db.projectTeams.find((pair) => pair.id === task.projectTeamId),
    ).projectId;
    return { config, type, projectId };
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
