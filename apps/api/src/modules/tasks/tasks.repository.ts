import {
  id,
  status,
  type TaskRecord,
  type TaskCard,
  type Task,
} from "@colen/shared";
import { z } from "zod";
import type { Db } from "../../database/schema";
import { find, pageFields, person, type Context } from "../../hooks/authorize";

export const sprintFilter = z.union([id, z.literal("backlog")]).optional();
export const listQuery = z.strictObject({
  ...pageFields,
  q: z.string().trim().optional(),
  status: status.optional(),
  teamId: id.optional(),
  sprintId: sprintFilter,
  assigneeId: z.union([id, z.literal("unassigned")]).optional(),
  deleted: z.enum(["true", "false"]).optional(),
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
  return {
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
    teamId: pair.teamId,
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
