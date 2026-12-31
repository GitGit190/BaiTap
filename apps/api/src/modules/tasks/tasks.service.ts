import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { taskFields, TaskRecord, Permission } from "@colen/shared";
import type { Db } from "../../database/schema";
import { ensure, find, type Context } from "../../hooks/authorize";

export function target(ctx: Context, ...keys: Permission[]) {
  const task = find(
    ctx.db.tasks.find(
      (t) =>
        t.id === ctx.params.taskId &&
        !!t.deletedAt === keys.includes("RESTORE_TASK"),
    ),
  );
  const pair = find(ctx.allowed.find((p) => p.id === task.projectTeamId));
  ctx.project(pair.projectId, "VIEW_TASK", ...keys);
  return task;
}
export function eligible(db: Db, pairId: string, userId: string) {
  return (
    db.projectTeamMembers.some(
      (m) => m.projectTeamId === pairId && m.userId === userId,
    ) && db.users.some((u) => u.id === userId && !u.disabledAt)
  );
}
export function eligibleProjectMember(db: Db, pairId: string, userId: string) {
  const projectId = db.projectTeams.find((pair) => pair.id === pairId)?.projectId;
  return !!projectId &&
    db.projectMembers.some((member) => member.projectId === projectId && member.userId === userId) &&
    db.users.some((user) => user.id === userId && !user.disabledAt);
}
export function checkAssignment(db: Db, pairId: string, userId: string | null) {
  ensure(!userId || eligible(db, pairId, userId), 422, "ASSIGNEE_OUTSIDE_TEAM");
}
export function checkSprint(db: Db, pairId: string, sprintId: string | null) {
  if (!sprintId) return;
  const s = db.sprints.find((s) => s.id === sprintId);
  ensure(s && s.projectTeamId === pairId, 422, "SPRINT_OUTSIDE_TEAM");
  ensure(s.state !== "COMPLETED", 409, "SPRINT_CLOSED");
}
export function newTask(
  project: Db["projects"][number],
  pairId: string,
  reporterId: string,
  now: string,
  input: z.infer<typeof taskFields>,
): TaskRecord {
  return {
    id: randomUUID(),
    projectTeamId: pairId,
    code: project.key + "-" + project.nextTaskNumber++,
    reporterId,
    status: "TODO",
    createdAt: now,
    updatedAt: now,
    version: 1,
    description: null,
    dueDate: null,
    assigneeId: null,
    sprintId: null,
    deletedAt: null,
    deletedBy: null,
    priority: "MEDIUM",
    ...input,
  };
}
function state(t: TaskRecord) {
  return {
    projectTeamId: t.projectTeamId,
    status: t.status,
    sprintId: t.sprintId,
    deleted: !!t.deletedAt,
  };
}
export function record(
  ctx: Context,
  task: TaskRecord,
  previous: TaskRecord | null,
  action: string,
) {
  if (previous?.status === "DONE" && task.status !== "DONE")
    ensure(!task.assigneeId || eligibleProjectMember(ctx.db, task.projectTeamId, task.assigneeId), 422, "ASSIGNEE_OUTSIDE_PROJECT");
  const before = previous ? state(previous) : null,
    after = state(task);
  if (previous) {
    task.version++;
    task.updatedAt = ctx.now;
  }
  if (JSON.stringify(before) !== JSON.stringify(after))
    ctx.db.taskEvents.push({
      taskId: task.id,
      actorId: ctx.user.id,
      assigneeId: task.assigneeId,
      at: ctx.now,
      kind: action,
      revision: ctx.db.revision,
      seq: ctx.db.taskEvents.length,
      before,
      after,
    });
  const pair = find(ctx.allowed.find((p) => p.id === task.projectTeamId));
  const changed = (Object.keys(task) as (keyof TaskRecord)[]).filter(
    (k) => k !== "updatedAt" && k !== "version" && task[k] !== previous?.[k],
  );
  const pick = (row: TaskRecord) =>
    Object.fromEntries(changed.map((k) => [k, row[k]]));
  ctx.audit(
    "task." + action,
    task.id,
    previous ? pick(previous) : null,
    pick(task),
    pair.projectId,
    pair.id,
  );
}
