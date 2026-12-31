import { z } from "zod";
import {
  completionPeriods,
  id,
  type CompletionPeriod,
  type UserCompletionReport,
  type UserDetail,
  type UserTaskHistoryRow,
} from "@colen/shared";
import type { Db, TaskEvent } from "../../database/schema";
import {
  find,
  paginate,
  pageFields,
  type Endpoint,
} from "../../hooks/authorize";
import { publicUser } from "../auth/auth.repository";

const timeZone = "Asia/Ho_Chi_Minh";
const localDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const calendarDate = (key: string) => new Date(key + "T00:00:00Z");
const compareEvents = (a: TaskEvent, b: TaskEvent) =>
  a.at.localeCompare(b.at) || a.revision - b.revision || a.seq - b.seq;

function assignments(db: Pick<Db, "auditLogs">) {
  const byTask = new Map<string, { at: string; assigneeId: string | null }[]>();
  for (const audit of db.auditLogs) {
    if (audit.entityType !== "task") continue;
    const assigned = id.nullable().safeParse(audit.after?.assigneeId);
    if (!assigned.success) continue;
    const entries = byTask.get(audit.entityId) ?? [];
    entries.push({ at: audit.at, assigneeId: assigned.data });
    byTask.set(audit.entityId, entries);
  }
  return byTask;
}

function historicalAssignee(
  event: TaskEvent,
  recorded: ReturnType<typeof assignments>,
) {
  if (event.assigneeId !== undefined) return event.assigneeId;
  let latest: string | undefined;
  let assignee: string | null | undefined;
  for (const entry of recorded.get(event.taskId) ?? []) {
    // Legacy audit rows have no common sequence with task events at the same instant.
    if (entry.at === event.at) return undefined;
    if (entry.at > event.at || (latest && entry.at < latest)) continue;
    assignee =
      entry.at === latest && assignee !== entry.assigneeId
        ? undefined
        : entry.assigneeId;
    latest = entry.at;
  }
  return assignee;
}

export function completionReport(
  db: Pick<Db, "auditLogs" | "taskEvents">,
  userId: string,
  period: CompletionPeriod,
  anchor: string,
): UserCompletionReport {
  const start = calendarDate(anchor);
  if (period === "year") start.setUTCMonth(0, 1);
  if (period === "month") start.setUTCDate(1);
  if (period === "week")
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));

  function shift(date: Date, amount: number, wholePeriod = false) {
    const next = new Date(date);
    if (period === "year")
      next.setUTCMonth(next.getUTCMonth() + amount * (wholePeriod ? 12 : 1));
    else if (period === "month" && wholePeriod)
      next.setUTCMonth(next.getUTCMonth() + amount);
    else
      next.setUTCDate(
        next.getUTCDate() + amount * (period === "week" && wholePeriod ? 7 : 1),
      );
    return next;
  }

  const end = shift(start, 1, true);
  const points = new Map<string, number>();
  for (let date = start; date < end; date = shift(date, 1))
    points.set(isoDay(date), 0);

  const recorded = assignments(db);
  const seen = new Set<string>();
  const completions = db.taskEvents
    .filter(
      (event) =>
        event.before &&
        event.before.status !== "DONE" &&
        event.after.status === "DONE" &&
        !event.after.deleted,
    )
    .sort(compareEvents);
  for (const event of completions) {
    if (seen.has(event.taskId)) continue;
    seen.add(event.taskId);
    if (historicalAssignee(event, recorded) !== userId) continue;
    const date = localDate.format(new Date(event.at));
    const bucket = period === "year" ? date.slice(0, 7) + "-01" : date;
    const count = points.get(bucket);
    if (count !== undefined) points.set(bucket, count + 1);
  }
  return {
    timeZone,
    start: isoDay(start),
    end: isoDay(end),
    previous: isoDay(shift(start, -1, true)),
    next: isoDay(end),
    points: Array.from(points, ([date, done]) => ({ date, done })),
  };
}

function userDetail(
  db: Db,
  userId: string,
  page: { page: number; pageSize: number },
): UserDetail {
  const user = publicUser(find(db.users.find((row) => row.id === userId)));
  const teamsById = new Map(db.teams.map((team) => [team.id, team]));
  const projectsById = new Map(
    db.projects.map((project) => [project.id, project]),
  );
  const pairsById = new Map(db.projectTeams.map((pair) => [pair.id, pair]));
  const roster = db.teamMembers.filter((member) => member.userId === userId);
  const titles = new Map(
    roster.map(({ teamId, jobTitle }) => [teamId, jobTitle]),
  );
  const projectMemberships = db.projectMembers.filter(
    (member) => member.userId === userId,
  );
  const pairMemberships = db.projectTeamMembers
    .filter((member) => member.userId === userId)
    .map(({ projectTeamId }) => find(pairsById.get(projectTeamId)));
  const projectIds = new Set([
    ...projectMemberships.map(({ projectId }) => projectId),
    ...pairMemberships.map(({ projectId }) => projectId),
  ]);
  const recorded = assignments(db);
  const latest = new Map<string, TaskEvent>();
  for (const event of db.taskEvents) {
    if (
      event.actorId !== userId &&
      historicalAssignee(event, recorded) !== userId
    )
      continue;
    const previous = latest.get(event.taskId);
    if (!previous || compareEvents(previous, event) < 0)
      latest.set(event.taskId, event);
  }
  const history: UserTaskHistoryRow[] = [];
  for (const task of db.tasks) {
    const event = latest.get(task.id);
    const current = task.assigneeId === userId || task.reporterId === userId;
    const lastAssignment = (recorded.get(task.id) ?? [])
      .filter((entry) => entry.assigneeId === userId)
      .reduce((at, entry) => (entry.at > at ? entry.at : at), "");
    const latestAt = [
      current ? task.updatedAt : "",
      event?.at ?? "",
      lastAssignment,
    ]
      .sort()
      .at(-1);
    if (!latestAt) continue;
    const historic = !current && event?.at === latestAt ? event : undefined;
    const pair = find(
      pairsById.get(historic?.after.projectTeamId ?? task.projectTeamId),
    );
    history.push({
      id: task.id,
      code: task.code,
      title: task.title,
      status: historic?.after.status ?? task.status,
      deletedAt: task.deletedAt,
      projectId: pair.projectId,
      projectName: find(projectsById.get(pair.projectId)).name,
      teamName: find(teamsById.get(pair.teamId)).name,
      currentProjectTeamId: task.projectTeamId,
      at: latestAt,
    });
  }
  history.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  return {
    user,
    teams: roster.map(({ teamId, jobTitle }) => {
      const { id, name, type, avatarId } = find(teamsById.get(teamId));
      return { id, name, type, avatarId, jobTitle };
    }),
    projects: Array.from(projectIds, (projectId) => {
      const { id, key, name, avatarId, archivedAt } = find(
        projectsById.get(projectId),
      );
      return {
        id,
        key,
        name,
        avatarId,
        archivedAt,
        preset:
          projectMemberships.find((member) => member.projectId === id)
            ?.preset ?? null,
        teams: pairMemberships
          .filter((pair) => pair.projectId === id)
          .map(({ teamId }) => ({
            id: teamId,
            name: find(teamsById.get(teamId)).name,
            avatarId: find(teamsById.get(teamId)).avatarId,
            type: find(teamsById.get(teamId)).type,
            jobTitle: titles.get(teamId) ?? null,
          })),
      };
    }),
    history: paginate(history, page),
  };
}

export function userDetailRoutes(route: Endpoint) {
  route("GET", "/users/:userId", (ctx) => {
    ctx.admin();
    return userDetail(
      ctx.db,
      ctx.params.userId,
      z.strictObject(pageFields).parse(ctx.req.query),
    );
  });
  route("GET", "/users/:userId/completion-report", (ctx) => {
    ctx.admin();
    const user = find(ctx.db.users.find((row) => row.id === ctx.params.userId));
    const { period, date } = z
      .strictObject({
        period: z.enum(completionPeriods).default("year"),
        date: z.iso
          .date()
          .refine((value) => value >= "1901-01-01" && value <= "9998-12-31")
          .optional(),
      })
      .parse(ctx.req.query);
    return completionReport(
      ctx.db,
      user.id,
      period,
      date ?? localDate.format(new Date(ctx.now)),
    );
  });
}
