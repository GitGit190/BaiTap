import { z } from "zod";
import {
  id,
  text,
  timestamp,
  status,
  userSchema,
  projectSchema,
  teamSchema,
  projectMemberSchema,
  projectTeamSchema,
  taskSchema,
  sprintSchema,
  configurationSchema,
  attachmentSchema,
  fieldValueSchema,
  configurationIssues,
  type TaskConfiguration,
} from "@colen/shared";
const state = z.strictObject({
  status,
  sprintId: id.nullable(),
  projectTeamId: id,
  deleted: z.boolean(),
});
const count = z.int().nonnegative();
const extra = z.record(z.string(), z.unknown()).nullable();
const configurationChange = z.strictObject({
  attribute: text,
  before: fieldValueSchema,
  after: fieldValueSchema,
});
const configurationEvent = z.union([
  z.strictObject({
    taskId: id, actorId: id, at: timestamp, revision: count,
    kind: z.enum(["field", "status", "configuration"]),
    change: configurationChange,
  }),
  z.strictObject({
    taskId: id, actorId: id, at: timestamp, revision: count,
    kind: z.enum(["field", "status", "configuration"]),
    key: text, before: fieldValueSchema, after: fieldValueSchema,
  }).transform(({ key, before, after, ...event }) => ({
    ...event, change: { attribute: key, before, after },
  })),
]);
const database = z.strictObject({
  schemaVersion: z.literal(1),
  revision: count,
  projectConfigurations: z.array(z.strictObject({
    projectId: id,
    version: z.int().positive(),
    activeRevision: z.int().positive().nullable(),
    draft: configurationSchema.nullable(),
    revisions: z.array(z.strictObject({
      revision: z.int().positive(), config: configurationSchema,
      at: timestamp, actorId: id,
    })),
  })).optional(),
  configurationEvents: z.array(configurationEvent).optional(),
  attachments: z.array(attachmentSchema).optional(),
  users: z.array(userSchema.extend({ passwordHash: text })),
  sessions: z.array(
    z.strictObject({
      id,
      userId: id,
      tokenHash: text,
      expiresAt: timestamp,
      revokedAt: timestamp.nullable(),
    }),
  ),
  projects: z.array(
    projectSchema.extend({ nextTaskNumber: z.int().positive() }),
  ),
  teams: z.array(teamSchema),
  teamMembers: z.array(
    z.strictObject({ teamId: id, userId: id, jobTitle: text.nullable() }),
  ),
  projectMembers: z.array(projectMemberSchema),
  projectTeams: z.array(projectTeamSchema),
  projectTeamMembers: z.array(
    z.strictObject({ projectTeamId: id, userId: id }),
  ),
  tasks: z.array(taskSchema),
  comments: z.array(
    z.strictObject({
      id,
      taskId: id,
      authorId: id,
      body: text,
      createdAt: timestamp,
      deletedAt: timestamp.nullable(),
      deletedBy: id.nullable(),
    }),
  ),
  sprints: z.array(sprintSchema),
  taskEvents: z.array(
    z.strictObject({
      taskId: id,
      actorId: id,
      assigneeId: id.nullable().optional(),
      kind: text,
      at: timestamp,
      revision: count,
      seq: count,
      before: state.nullable(),
      after: state,
    }),
  ),
  sprintSnapshots: z.array(
    z.strictObject({
      sprintId: id,
      closedAt: timestamp,
      closedBy: id,
      tasks: z.array(z.strictObject({ id, code: text, status })),
      total: count,
      done: count,
      daily: z.array(z.strictObject({ date: z.iso.date(), done: count })),
    }),
  ),
  auditLogs: z.array(
    z.strictObject({
      id,
      actorId: id,
      projectId: id.nullable(),
      projectTeamId: id.nullable(),
      action: text,
      entityType: text,
      entityId: id,
      before: extra,
      after: extra,
      at: timestamp,
      requestId: text,
    }),
  ),
});
export type Db = z.infer<typeof database>;
export type TaskEvent = Db["taskEvents"][number];
export function validate(input: unknown): Db {
  const db = database.parse(input);
  function check(value: unknown) {
    if (!value) throw Error("Database integrity check failed");
  }
  function unique(values: string[]) {
    const keys = new Set(values);
    check(keys.size === values.length);
    return keys;
  }
  const users = unique(db.users.map((u) => u.id)),
    projects = unique(db.projects.map((p) => p.id)),
    teams = unique(db.teams.map((t) => t.id));
  unique(db.users.map((u) => u.email.toLowerCase()));
  unique(db.projects.map((p) => p.key));
  unique(db.projectTeams.map((t) => t.id));
  unique(db.projectTeams.map((t) => t.projectId + t.teamId));
  const pairs = new Map(db.projectTeams.map((t) => [t.id, t]));
  for (const t of pairs.values())
    check(projects.has(t.projectId) && teams.has(t.teamId));
  const roster = unique(db.teamMembers.map((m) => m.teamId + m.userId)),
    members = unique(db.projectMembers.map((m) => m.projectId + m.userId));
  for (const m of db.teamMembers)
    check(teams.has(m.teamId) && users.has(m.userId));
  for (const m of db.projectMembers) {
    check(projects.has(m.projectId) && users.has(m.userId));
    unique(m.permissions);
  }
  unique(
    db.projectTeamMembers.map((m) => m.projectTeamId + m.userId),
  );
  for (const m of db.projectTeamMembers) {
    const t = pairs.get(m.projectTeamId);
    check(
      t &&
        roster.has(t.teamId + m.userId) &&
        members.has(t.projectId + m.userId),
    );
  }
  unique(db.sessions.map((s) => s.id));
  unique(db.sessions.map((s) => s.tokenHash));
  for (const s of db.sessions) check(users.has(s.userId));
  unique(db.sprints.map((s) => s.id));
  const sprintPairs = new Map(db.sprints.map((s) => [s.id, s.projectTeamId]));
  unique(
    db.sprints.filter((s) => s.state === "ACTIVE").map((s) => s.projectTeamId),
  );
  unique(
    db.sprints
      .filter((s) => s.state === "PLANNED")
      .map((s) => s.projectTeamId + s.position),
  );
  const snapshots = unique(db.sprintSnapshots.map((s) => s.sprintId));
  for (const s of db.sprints) {
    check(pairs.has(s.projectTeamId) && s.plannedEnd >= s.plannedStart);
    check((s.state === "COMPLETED") === snapshots.has(s.id));
    check(
      (s.state === "COMPLETED") === !!s.completedAt &&
        (s.state !== "PLANNED") === !!s.startedAt,
    );
  }
  const tasks = unique(db.tasks.map((t) => t.id));
  const projectsById = new Map(db.projects.map((p) => [p.id, p]));
  const configurations = new Map<string, Map<number, TaskConfiguration>>();
  unique((db.projectConfigurations ?? []).map((c) => c.projectId));
  for (const config of db.projectConfigurations ?? []) {
    check(projects.has(config.projectId));
    unique(config.revisions.map((r) => String(r.revision)));
    check(config.activeRevision === null || config.revisions.some((r) => r.revision === config.activeRevision));
    for (const revision of config.revisions)
      check(users.has(revision.actorId) && configurationIssues(revision.config).length === 0);
    configurations.set(
      config.projectId,
      new Map(config.revisions.map((r) => [r.revision, r.config])),
    );
  }
  unique(db.tasks.map((t) => t.code));
  for (const t of db.tasks) {
    const pair = pairs.get(t.projectTeamId);
    const p = pair && projectsById.get(pair.projectId);
    if (t.configured) {
      const config =
        p && configurations.get(p.id)?.get(t.configured.revision);
      const type = config?.types.find((item) => item.id === t.configured?.typeId);
      check(type && config?.statuses.some((status) => status.id === t.configured!.statusId));
    }
    check(
      p &&
        t.code.startsWith(p.key + "-") &&
        Number(t.code.split("-")[1]) < p.nextTaskNumber,
    );
    check(users.has(t.reporterId) && (!t.deletedBy || users.has(t.deletedBy)));
    if (t.assigneeId)
      check(
        users.has(t.assigneeId) &&
          (t.deletedAt || t.status === "DONE" || members.has(pair!.projectId + t.assigneeId)),
      );
    if (t.sprintId)
      check(sprintPairs.get(t.sprintId) === t.projectTeamId);
  }
  for (const event of db.configurationEvents ?? [])
    check(tasks.has(event.taskId) && users.has(event.actorId));
  unique((db.attachments ?? []).map((file) => file.id));
  for (const file of db.attachments ?? [])
    check(
      projects.has(file.projectId) &&
        users.has(file.uploaderId) &&
        (!file.taskId || tasks.has(file.taskId)),
    );
  for (const s of db.sprintSnapshots) {
    check(sprintPairs.has(s.sprintId) && users.has(s.closedBy));
    check(
      s.total === s.tasks.length &&
        s.done === s.tasks.filter((t) => t.status === "DONE").length,
    );
    unique(s.tasks.map((t) => t.id));
    check(s.tasks.every((t) => tasks.has(t.id)));
  }
  unique(db.comments.map((c) => c.id));
  for (const c of db.comments)
    check(
      tasks.has(c.taskId) &&
        users.has(c.authorId) &&
        (!c.deletedBy || users.has(c.deletedBy)),
    );
  unique(db.taskEvents.map((e) => e.revision + ":" + e.seq));
  for (const e of db.taskEvents) {
    check(
      tasks.has(e.taskId) &&
        users.has(e.actorId) &&
        (!e.assigneeId || users.has(e.assigneeId)) &&
        e.revision <= db.revision,
    );
    for (const v of [e.before, e.after])
      if (v)
        check(
          pairs.has(v.projectTeamId) &&
            (!v.sprintId || sprintPairs.get(v.sprintId) === v.projectTeamId),
        );
  }
  unique(db.auditLogs.map((l) => l.id));
  for (const l of db.auditLogs)
    check(
      users.has(l.actorId) &&
        (!l.projectId || projects.has(l.projectId)) &&
        (!l.projectTeamId ||
          pairs.get(l.projectTeamId)?.projectId === l.projectId),
    );
  return db;
}
