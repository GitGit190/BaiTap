import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  id,
  status,
  taskFields,
  text,
  type FieldValue,
  type TaskRecord,
  ASSIGNEE_FIELD_ID,
  customFieldIds,
  DUE_DATE_FIELD_ID,
  PRIORITY_FIELD_ID,
  withoutAssignee,
  type Permission,
  type TaskForm,
  compatibleStatus,
  formDefaults,
  isEmptyValue,
  SUMMARY_FIELD_ID,
  taskForm,
  validateSubmission,
  fieldValuesSchema as valuesSchema,
} from "@colen/shared";
import {
  addConfigurationEvent,
  changeTaskFields,
  configurationEntry,
  configurationFor,
  setValues,
} from "../configuration/configuration.service";
import { completedSprintIds } from "../sprints/sprints.repository";
import { configuredList } from "../configuration/configuration-list";
import {
  ensure,
  find,
  paginate,
  P,
  C,
  T,
  type Context,
  type Endpoint,
} from "../../hooks/authorize";
import {
  card,
  detail,
  filterTasks,
  actor,
  listQuery,
  sprintFilter,
} from "./tasks.repository";
import {
  target,
  newTask,
  record,
  checkAssignment,
  eligible,
  eligibleProjectMember,
  checkSprint,
} from "./tasks.service";

import { taskAttachments } from "../attachments/attachments.repository";
import { AppError } from "../../errors/AppError";

/** Built-in fields of a request by field ID, optionally only those on a form. */
function taskFieldChanges(
  input: Partial<Pick<TaskRecord, "priority" | "dueDate" | "assigneeId">>,
  form?: TaskForm,
): Record<string, FieldValue> {
  const changes = {
    [PRIORITY_FIELD_ID]: input.priority,
    [DUE_DATE_FIELD_ID]: input.dueDate,
    [ASSIGNEE_FIELD_ID]: input.assigneeId,
  };
  const ids = form && customFieldIds(form);
  return Object.fromEntries(
    Object.entries(changes).flatMap(([id, value]) =>
      value === undefined || (ids && !ids.includes(id)) ? [] : [[id, value]]),
  );
}

export function taskRoutes(route: Endpoint) {
  route("GET", "/me/tasks", (ctx) => {
    const allowedPairs = ctx.allowed.filter((pair) =>
      ctx.can(pair.projectId, "VIEW_TASK"),
    );
    const writableProjects = new Set(
      ctx.db.projects
        .filter(
          (project) =>
            !project.archivedAt && ctx.can(project.id, "CHANGE_STATUS"),
        )
        .map((project) => project.id),
    );
    const projectsByPair = new Map(
      allowedPairs.map((pair) => [pair.id, pair.projectId]),
    );
    const closedSprints = completedSprintIds(ctx.db);
    return filterTasks(ctx.db.tasks, allowedPairs, {
      assigneeId: ctx.user.id,
    }).map((task) => ({
      ...card(ctx, task),
      assignee: task.assigneeId ? actor(ctx, task.assigneeId) : null,
      canChangeStatus:
        writableProjects.has(projectsByPair.get(task.projectTeamId) ?? "") &&
        (!task.sprintId || !closedSprints.has(task.sprintId)),
    }));
  });
  route("GET", P + "/tasks", (ctx) => {
    const q = listQuery.parse(ctx.req.query);
    const p = ctx.project(ctx.params.projectId, "VIEW_TASK");
    if (q.deleted === "true") ensure(ctx.can(p.id, "RESTORE_TASK"));
    if (q.sprintId) ensure(ctx.can(p.id, "VIEW_SPRINT"));
    const pairs = ctx.allowed.filter((x) => x.projectId === p.id);
    if (q.teamId) find(pairs.find((x) => x.teamId === q.teamId));
    const config = configurationFor(ctx.db, p.id);
    let tasks = filterTasks(
      ctx.db.tasks,
      pairs,
      config ? { ...q, q: undefined } : q,
    );
    if (config && q.q) {
      const term = q.q.toLocaleLowerCase();
      tasks = tasks.filter((task) =>
        [
          task.code,
          task.title,
          ...Object.values(task.configured?.values ?? {}).flat(),
        ].some((value) =>
          String(value ?? "")
            .toLocaleLowerCase()
            .includes(term),
        ),
      );
    }
    const page = paginate(configuredList(tasks, config, q, ctx.db.users), q);
    return { ...page, items: page.items.map((t) => card(ctx, t)) };
  });
  route("GET", C + "/board", (ctx) => {
    const pair = ctx.pair("VIEW_TASK");
    const { sprintId } = z
      .strictObject({ sprintId: sprintFilter })
      .parse(ctx.req.query);
    const visible = ctx.can(pair.projectId, "VIEW_SPRINT");
    if (sprintId) ensure(visible);
    const tasks = filterTasks(ctx.db.tasks, [pair], { sprintId }).map((t) =>
      card(ctx, t),
    );
    return {
      tasks,
      ...(visible
        ? {
            sprints: ctx.db.sprints
              .filter((s) => s.projectTeamId === pair.id)
              .sort((a, b) => a.position - b.position),
          }
        : {}),
    };
  });
  route("GET", C + "/backlog", (ctx) =>
    filterTasks(ctx.db.tasks, [ctx.pair("VIEW_TASK")], {
      sprintId: "backlog",
    }).map((t) => card(ctx, t)),
  );
  route(
    "POST",
    C + "/tasks",
    (ctx) => {
      const pair = ctx.pair("VIEW_TASK", "CREATE_TASK");
      const { typeId, formId, values, ...input } = taskFields
        .extend({
          typeId: z.string().optional(),
          formId: z.string().optional(),
          values: valuesSchema.optional(),
        })
        .parse(ctx.req.body);
      if (input.assigneeId) {
        ctx.pair("ASSIGN_TASK");
        checkAssignment(ctx.db, pair.id, input.assigneeId);
      }
      if (input.sprintId) {
        ctx.pair("VIEW_SPRINT", "MANAGE_SPRINT_TASKS");
        checkSprint(ctx.db, pair.id, input.sprintId);
      }
      const task = newTask(ctx.project(), pair.id, ctx.user.id, ctx.now, input);
      const config = configurationFor(ctx.db, pair.projectId);
      if (config) {
        const chosen = formId
          ? find(config.forms.find((item) => item.id === formId))
          : undefined;
        const type = find(
          config.types.find(
            (item) =>
              item.id === (typeId ?? chosen?.typeId ?? config.types[0].id),
          ),
        );
        ensure(
          !chosen || chosen.typeId === type.id,
          422,
          "FORM_TYPE_MISMATCH",
        );
        const stored = chosen ?? taskForm(config, { typeId: type.id });
        const form = ctx.can(pair.projectId, "ASSIGN_TASK") ? stored : withoutAssignee(stored);
        // Omitted fields take the default of the form, an explicit null leaves them empty.
        const answers = { ...formDefaults(form), ...taskFieldChanges(input, form), ...values };
        const errors = validateSubmission(config, form, {
          title: input.title,
          summary: input.description ?? null,
          values: answers,
        });
        if (Object.keys(errors).length)
          throw new AppError(422, "INVALID_CUSTOM_FIELDS", errors);
        const status = find(
          config.statuses.find(
            (item) => item.id === type.workflow.initialStatusId,
          ),
        );
        const revision = find(
          configurationEntry(ctx.db, pair.projectId)?.activeRevision ?? undefined,
        );
        task.configured = {
          typeId: type.id,
          ...(config.forms.includes(stored) ? { formId: stored.id } : {}),
          statusId: status.id,
          revision,
          values: {},
        };
        task.status = compatibleStatus(status);
        setValues(ctx, task, answers, [], {});
        addConfigurationEvent(ctx, task, "status", "status", null, status.name);
      } else ensure(!typeId && !formId && !values, 422, "CONFIGURATION_NOT_ACTIVE");
      ctx.db.tasks.push(task);
      record(ctx, task, null, "created");
      return detail(ctx, task);
    },
    201,
  );
  route("GET", T, (ctx) => detail(ctx, target(ctx)));
  function change(
    method: "POST" | "PATCH" | "DELETE",
    suffix: string,
    key: Permission,
    action: string,
    apply: (ctx: Context, t: TaskRecord) => void,
  ) {
    route(
      method,
      T + suffix,
      (ctx) => {
        const t = target(ctx, key);
        ctx.version(t);
        const old = { ...t };
        apply(ctx, t);
        if (JSON.stringify(old) !== JSON.stringify(t))
          record(ctx, t, old, action);
        if (method !== "DELETE") return detail(ctx, t);
      },
      method === "DELETE" ? 204 : 200,
    );
  }
  change("PATCH", "", "EDIT_TASK", "updated", (ctx, t) => {
    const body = taskFields
      .omit({ assigneeId: true, sprintId: true })
      .partial()
      .refine((fields) => Object.keys(fields).length > 0)
      .parse(ctx.req.body);
    // Tasks created before the summary became required may stay without one.
    if (
      t.configured &&
      body.description !== undefined &&
      isEmptyValue(body.description) &&
      !isEmptyValue(t.description)
    )
      throw new AppError(422, "INVALID_CUSTOM_FIELDS", {
        [SUMMARY_FIELD_ID]: "REQUIRED_FIELD",
      });
    const { priority, dueDate, ...rest } = body;
    Object.assign(t, rest);
    changeTaskFields(ctx, t, taskFieldChanges({ priority, dueDate }));
  });
  change("PATCH", "/status", "CHANGE_STATUS", "statusChanged", (ctx, t) => {
    ensure(!t.configured, 409, "USE_WORKFLOW_TRANSITION");
    const body = z.strictObject({ status }).parse(ctx.req.body);
    if (body.status !== t.status)
      checkSprint(ctx.db, t.projectTeamId, t.sprintId);
    t.status = body.status;
  });
  change("PATCH", "/assignee", "ASSIGN_TASK", "assigned", (ctx, t) => {
    const { assigneeId } = z
      .strictObject({ assigneeId: id.nullable() })
      .parse(ctx.req.body);
    checkAssignment(ctx.db, t.projectTeamId, assigneeId);
    changeTaskFields(ctx, t, taskFieldChanges({ assigneeId }));
  });
  change(
    "PATCH",
    "/sprint",
    "MANAGE_SPRINT_TASKS",
    "sprintChanged",
    (ctx, t) => {
      ctx.project(
        find(ctx.allowed.find((p) => p.id === t.projectTeamId)).projectId,
        "VIEW_SPRINT",
      );
      const { sprintId } = z
        .strictObject({ sprintId: id.nullable() })
        .parse(ctx.req.body);
      checkSprint(ctx.db, t.projectTeamId, t.sprintId);
      checkSprint(ctx.db, t.projectTeamId, sprintId);
      t.sprintId = sprintId;
    },
  );
  change("POST", "/move", "MOVE_TASK", "moved", (ctx, t) => {
    const { targetTeamId } = z
      .strictObject({ targetTeamId: id })
      .parse(ctx.req.body);
    const p = find(ctx.allowed.find((x) => x.id === t.projectTeamId));
    const next = find(
      ctx.allowed.find(
        (x) => x.projectId === p.projectId && x.teamId === targetTeamId,
      ),
    );
    ensure(next.id !== p.id, 422, "SAME_TEAM");
    if (t.sprintId)
      ctx.project(p.projectId, "MANAGE_SPRINT_TASKS", "VIEW_SPRINT");
    checkSprint(ctx.db, p.id, t.sprintId);
    t.projectTeamId = next.id;
    t.sprintId = null;
    if (t.assigneeId && !eligible(ctx.db, next.id, t.assigneeId))
      t.assigneeId = null;
  });
  change("DELETE", "", "DELETE_TASK", "deleted", (ctx, t) => {
    t.deletedAt = ctx.now;
    t.deletedBy = ctx.user.id;
  });
  change("POST", "/restore", "RESTORE_TASK", "restored", (ctx, t) => {
    t.deletedAt = t.deletedBy = null;
    if (t.assigneeId && !eligibleProjectMember(ctx.db, t.projectTeamId, t.assigneeId))
      t.assigneeId = null;
    const snapshot = ctx.db.sprintSnapshots.find(
      (s) => s.sprintId === t.sprintId,
    );
    if (
      snapshot &&
      !snapshot.tasks.some((x) => x.id === t.id && x.status === "DONE")
    )
      t.sprintId = null;
  });
  route("GET", T + "/attachments", (ctx) =>
    taskAttachments(ctx.db, target(ctx)),
  );
  route("GET", T + "/history", (ctx) => {
    const task = target(ctx);
    return ctx.db.taskEvents
      .filter(
        (e) => e.taskId === task.id && e.before?.status !== e.after.status,
      )
      .map((e) => ({
        actor: actor(ctx, e.actorId),
        at: e.at,
        from: e.before?.status ?? null,
        to: e.after.status,
      }));
  });
  route("GET", T + "/comments", (ctx) => {
    const task = target(ctx);
    return ctx.db.comments
      .filter((c) => c.taskId === task.id && !c.deletedAt)
      .map(({ authorId, taskId, id, body, createdAt }) => ({
        author: actor(ctx, authorId),
        taskId,
        id,
        body,
        createdAt,
      }));
  });
  route(
    "POST",
    T + "/comments",
    (ctx) => {
      const task = target(ctx, "ADD_COMMENT");
      const data = {
        id: randomUUID(),
        taskId: task.id,
        body: z.strictObject({ body: text }).parse(ctx.req.body).body,
        createdAt: ctx.now,
      };
      ctx.db.comments.push({
        ...data,
        authorId: ctx.user.id,
        deletedAt: null,
        deletedBy: null,
      });
      ctx.audit(
        "comment.added",
        data.id,
        null,
        { taskId: task.id },
        find(ctx.allowed.find((p) => p.id === task.projectTeamId)).projectId,
        task.projectTeamId,
      );
      return { ...data, author: actor(ctx, ctx.user.id) };
    },
    201,
  );
  route(
    "DELETE",
    T + "/comments/:commentId",
    (ctx) => {
      const task = target(ctx, "DELETE_OTHER_COMMENT");
      const comment = find(
        ctx.db.comments.find(
          (c) =>
            c.taskId === task.id &&
            c.id === ctx.params.commentId &&
            !c.deletedAt,
        ),
      );
      comment.deletedAt = ctx.now;
      comment.deletedBy = ctx.user.id;
      ctx.audit(
        "comment.deleted",
        comment.id,
        { taskId: task.id },
        null,
        find(ctx.allowed.find((p) => p.id === task.projectTeamId)).projectId,
        task.projectTeamId,
      );
    },
    204,
  );
}
