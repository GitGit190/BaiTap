import type { Report, Sprint, TaskRecord } from "@colen/shared";
import type { Db, TaskEvent } from "../../database/schema";
import { ensure, find, type Context } from "../../hooks/authorize";
import { record } from "../tasks/tasks.service";

const DAY = 86400000;
const OFFSET = 7 * 3600000;
const localDay = (iso: string) =>
  new Date(Date.parse(iso) + OFFSET).toISOString().slice(0, 10);
export function progress(done: number, total: number) {
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}
export function dailyDone(sprint: Sprint, events: TaskEvent[], asOf: string) {
  if (!sprint.startedAt) return [];
  const start = Date.parse(localDay(sprint.startedAt)),
    end = Date.parse(localDay(asOf));
  const contributes = (v: TaskEvent["before"]) =>
    Number(v?.sprintId === sprint.id && v.status === "DONE" && !v.deleted);
  const changes = events
    .filter(
      (e) =>
        e.at <= asOf &&
        (e.after.sprintId === sprint.id || e.before?.sprintId === sprint.id),
    )
    .sort(
      (a, b) =>
        a.at.localeCompare(b.at) || a.revision - b.revision || a.seq - b.seq,
    );
  let cursor = 0,
    done = 0;
  const daily = [];
  for (let day = start; day <= end; day += DAY) {
    const cutoff = day + DAY - OFFSET;
    while (cursor < changes.length && Date.parse(changes[cursor].at) < cutoff) {
      const e = changes[cursor++];
      done += contributes(e.after) - contributes(e.before);
    }
    daily.push({ date: new Date(day).toISOString().slice(0, 10), done });
  }
  return daily;
}
export function report(db: Db, s: Sprint, now: string): Report {
  const meta = {
    sprintId: s.id,
    state: s.state,
    timeZone: "Asia/Ho_Chi_Minh" as const,
  };
  if (s.state === "COMPLETED") {
    const snap = find(db.sprintSnapshots.find((x) => x.sprintId === s.id));
    return {
      ...meta,
      asOf: snap.closedAt,
      daily: snap.daily,
      progress: progress(snap.done, snap.total),
    };
  }
  const tasks = s.startedAt
    ? db.tasks.filter((t) => t.sprintId === s.id && !t.deletedAt)
    : [];
  return {
    ...meta,
    asOf: now,
    daily: dailyDone(s, db.taskEvents, now),
    progress: progress(
      tasks.filter((t) => t.status === "DONE").length,
      tasks.length,
    ),
  };
}
export function assertCanStart(s: Sprint, sprints: Sprint[]) {
  ensure(s.state === "PLANNED", 409, "SPRINT_NOT_PLANNED");
  ensure(
    !sprints.some(
      (x) => x.projectTeamId === s.projectTeamId && x.state === "ACTIVE",
    ),
    409,
    "ACTIVE_SPRINT_EXISTS",
  );
}
export function unfinished(tasks: TaskRecord[], sprintId: string) {
  return tasks.filter(
    (t) => t.sprintId === sprintId && !t.deletedAt && t.status !== "DONE",
  );
}
export function complete(ctx: Context, s: Sprint) {
  ensure(s.state === "ACTIVE", 409, "SPRINT_NOT_ACTIVE");
  const {
    daily,
    progress: { total, done },
  } = report(ctx.db, s, ctx.now);
  const tasks = ctx.db.tasks.filter((t) => t.sprintId === s.id && !t.deletedAt);
  ctx.db.sprintSnapshots.push({
    sprintId: s.id,
    closedAt: ctx.now,
    closedBy: ctx.user.id,
    total,
    done,
    daily,
    tasks: tasks.map(({ id, code, status }) => ({ id, code, status })),
  });
  s.state = "COMPLETED";
  s.completedAt = ctx.now;
  s.version++;
  for (const task of unfinished(tasks, s.id)) {
    const before = { ...task };
    task.sprintId = null;
    record(ctx, task, before, "returnedToBacklog");
  }
  return { sprint: s, done, total, returnedToBacklog: total - done };
}
