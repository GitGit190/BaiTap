import {
  id,
  status,
  evaluateRule,
  compatibleStatus,
  type TaskRecord,
  type TaskCard,
  type Task,
} from "@colen/shared";
import { z } from "zod";
import type { Db } from "../../database/schema";
import { find, pageFields, person, type Context } from "../../hooks/authorize";
import { configurationFor } from "../configuration/configuration.service";

export const sprintFilter = z.union([id, z.literal("backlog")]).optional();
export const listQuery = z.strictObject({
  ...pageFields,
  q: z.string().trim().optional(),
  status: status.optional(),
  statusId: z.string().optional(),
  teamId: id.optional(),
  sprintId: sprintFilter,
  assigneeId: z.union([id, z.literal("unassigned")]).optional(),
  deleted: z.enum(["true", "false"]).optional(),
  customFieldId: z.string().optional(),
  customOperator: z.enum(["eq", "contains", "gt", "lt"]).optional(),
  customValue: z.string().optional(),
  sortFieldId: z.string().optional(),
  sortDirection: z.enum(["asc", "desc"]).optional(),
});
export function filterTasks(
  tasks: TaskRecord[],
  pairs: Db["projectTeams"],
  q: Partial<z.infer<typeof listQuery>>,
) {
  const scope = new Set(
    pairs.filter((p) => !q.teamId || q.teamId === p.teamId).map((p) => p.id),
  );
  const term = q.q?.trim().toLowerCase();
  return tasks
    .filter(
      (t) =>
        scope.has(t.projectTeamId) &&
        !!t.deletedAt === (q.deleted === "true") &&
        (!term ||
          t.code.toLowerCase().includes(term) ||
          t.title.toLowerCase().includes(term)) &&
        (!q.status || t.status === q.status) &&
        (!q.assigneeId || q.assigneeId === (t.assigneeId ?? "unassigned")) &&
        (!q.sprintId || q.sprintId === (t.sprintId ?? "backlog")),
    )
    .sort(
      (a, b) =>
        b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id),
    );
}
export function card(ctx: Context, t: TaskRecord): TaskCard {
  const pair = find(ctx.allowed.find((p) => p.id === t.projectTeamId));
  const {
    id,
    code,
    title,
    projectTeamId,
    status,
    priority,
    assigneeId,
    dueDate,
    version,
    deletedAt,
  } = t;
  const config = t.configured && configurationFor(ctx.db, pair.projectId, t.configured.revision);
  const configurationStatus = config?.statuses.find((item) => item.id === t.configured?.statusId);
  const type = config?.types.find((item) => item.id === t.configured?.typeId);
  const configurationTransitions = config?.workflow.transitions.filter((edge) =>
    edge.from === t.configured?.statusId &&
    ctx.can(pair.projectId, "CHANGE_STATUS") &&
    (edge.actor === "member" || (edge.actor === "assignee" ? t.assigneeId : t.reporterId) === ctx.user.id) &&
    (evaluateRule(edge.condition, t.configured!.values) || edge.requiredFieldIds.length > 0),
  ).flatMap(({ id, to, requiredFieldIds }) => {
    const target = config?.statuses.find((s) => s.id === to);
    return target ? [{ id, to, requiredFieldIds, name: target.name, status: compatibleStatus(target) }] : [];
  });
  return {
    id,
    code,
    title,
    projectTeamId,
    status,
    priority,
    assigneeId,
    assignee: assigneeId ? actor(ctx, assigneeId) : null,
    dueDate,
    version,
    deletedAt,
    teamId: pair.teamId,
    ...(t.configured ? { configured: t.configured } : {}),
    ...(type ? { configurationType: { id: type.id, name: type.name, icon: type.icon, color: type.color } } : {}),
    ...(configurationStatus ? { configurationStatus } : {}),
    ...(configurationTransitions ? { configurationTransitions } : {}),
    ...(ctx.can(pair.projectId, "VIEW_SPRINT") ? { sprintId: t.sprintId } : {}),
  };
}
export const actor = (ctx: Context, userId: string) =>
  person(find(ctx.db.users.find((u) => u.id === userId)));
export function detail(ctx: Context, t: TaskRecord): Task {
  return {
    ...card(ctx, t),
    description: t.description,
    reporter: actor(ctx, t.reporterId),
    assignee: t.assigneeId ? actor(ctx, t.assigneeId) : null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}
