import { randomUUID as uuid } from "node:crypto";
import { hash } from "argon2";
import { presets, priority, type Sprint, type TaskRecord } from "@colen/shared";
import type { Db } from "../schema";
import { expandDirectory } from "./directory";
import { enrichWorkspace } from "./workspace";
import fixture from "./seed.json";
export async function seed(now = Date.now()): Promise<Db> {
  const day = (n: number) => new Date(now + n * 86400000).toISOString();
  // Hashing is deliberately slow, and every demo account shares one password.
  const demoPasswordHash = await hash("ColenDemo!24");
  const users: Db["users"] = [];
  for (const [name, displayName] of fixture.users) {
    users.push({
      id: uuid(),
      email: name + "@colen.test",
      displayName,
      role: name === "admin" ? "ADMIN" : "MEMBER",
      disabledAt: null,
      passwordHash: demoPasswordHash,
    });
  }
  const [admin, minh, an, linh, viewer] = users;
  const project = (key: string, name: string) => ({
    id: uuid(),
    key,
    name,
    avatarId: key === "PAY" ? "avatar-02" : "avatar-01",
    description: null,
    archivedAt: null,
    nextTaskNumber: 1,
  });
  const col = project("COL", "Colen Workspace"),
    pay = project("PAY", "Payments");
  const web = {
      id: uuid(),
      name: "Web",
      type: "FUNCTIONAL" as const,
      avatarId: "avatar-05",
    },
    checkout = {
      id: uuid(),
      name: "Checkout",
      type: "CROSS_FUNCTIONAL" as const,
      avatarId: "avatar-12",
    };
  const pairs = [
    { id: uuid(), projectId: col.id, teamId: web.id },
    { id: uuid(), projectId: col.id, teamId: checkout.id },
    { id: uuid(), projectId: pay.id, teamId: web.id },
  ];
  const db: Db = {
    schemaVersion: 1,
    revision: 0,
    users,
    sessions: [],
    projects: [col, pay],
    teams: [web, checkout],
    teamMembers: [],
    projectMembers: [],
    projectTeams: pairs,
    projectTeamMembers: [],
    tasks: [],
    comments: [],
    sprints: [],
    taskEvents: [],
    sprintSnapshots: [],
    auditLogs: [],
  };
  const members = [[minh, an, viewer], [linh], [minh]];
  for (const [i, pair] of pairs.entries()) {
    for (const user of members[i]) {
      const userId = user.id;
      const preset = user === minh && i === 0 ? "MANAGER" : "BASE_MEMBER";
      if (
        !db.teamMembers.some(
          (m) => m.userId === userId && m.teamId === pair.teamId,
        )
      )
        db.teamMembers.push({
          userId,
          teamId: pair.teamId,
          jobTitle:
            user === viewer
              ? "Support Specialist"
              : user === an
                ? "QA Engineer"
                : user === linh
                  ? "Payments Engineer"
                  : "Frontend Developer",
        });
      db.projectMembers.push({
        projectId: pair.projectId,
        userId,
        preset,
        permissions:
          user === viewer
            ? ["VIEW_TASK", "VIEW_SPRINT", "ADD_COMMENT", "VIEW_REPORT"]
            : presets[preset],
        version: 1,
      });
      db.projectTeamMembers.push({ projectTeamId: pair.id, userId });
    }
    for (let j = 0; j < (i === 0 ? 3 : 1); j++) {
      const sprint: Sprint = {
        id: uuid(),
        projectTeamId: pair.id,
        name: "Sprint 0" + (j + 1),
        state: j ? "PLANNED" : "ACTIVE",
        position: j,
        plannedStart: day(j * 14 - 5).slice(0, 10),
        plannedEnd: day(j * 14 + 8).slice(0, 10),
        startedAt: j ? null : day(-5),
        completedAt: null,
        version: 1,
      };
      db.sprints.push(sprint);
    }
  }
  for (const [i, title] of fixture.titles.entries()) {
    const index = i < 25 ? 0 : i < 28 ? 1 : 2;
    const pair = pairs[index],
      p = index === 2 ? pay : col;
    const task: TaskRecord = {
      id: uuid(),
      projectTeamId: pair.id,
      code: p.key + "-" + p.nextTaskNumber++,
      title,
      description: null,
      priority: priority.options[(i * 3 + 2) % 5],
      status: "TODO",
      reporterId: admin.id,
      assigneeId:
        i % 5 === 4
          ? null
          : members[index][i % Math.min(2, members[index].length)].id,
      dueDate: day((i % 14) - 2).slice(0, 10),
      sprintId:
        db.sprints.filter((s) => s.projectTeamId === pair.id)[
          index ? 0 : i < 12 ? 0 : i < 16 ? 1 : i < 19 ? 2 : 3
        ]?.id ?? null,
      createdAt: day(-5),
      updatedAt: day(-5),
      deletedAt: null,
      deletedBy: null,
      version: 1,
    };
    db.tasks.push(task);
    const state = {
      projectTeamId: pair.id,
      sprintId: task.sprintId,
      status: task.status,
      deleted: false,
    };
    const event = {
      taskId: task.id,
      actorId: admin.id,
      at: task.createdAt,
      kind: "CREATED",
      revision: 0,
      seq: db.taskEvents.length,
      before: null,
      after: state,
    };
    db.taskEvents.push(event);
    if (i < 10) {
      task.status = i < 5 ? "DONE" : i < 8 ? "IN_PROGRESS" : "IN_REVIEW";
      task.updatedAt = day(-4 + (i % 5));
      task.version++;
      db.taskEvents.push({
        ...event,
        at: task.updatedAt,
        seq: db.taskEvents.length,
        kind: "STATUS_CHANGED",
        before: state,
        after: { ...state, status: task.status },
      });
    }
  }
  for (const [index, group] of fixture.groups.entries()) {
    const team = {
      id: uuid(),
      name: group.name,
      type:
        group.type === "FUNCTIONAL"
          ? ("FUNCTIONAL" as const)
          : ("CROSS_FUNCTIONAL" as const),
      avatarId: `avatar-${String(((index + 12) % 40) + 1).padStart(2, "0")}`,
    };
    const projectId = index % 2 ? pay.id : col.id;
    const pair = { id: uuid(), projectId, teamId: team.id };
    db.teams.push(team);
    db.projectTeams.push(pair);
    for (const [position, person] of group.members.entries()) {
      const userId = uuid();
      const preset = position ? "BASE_MEMBER" : "MANAGER";
      db.users.push({
        id: userId,
        email: person.email,
        displayName: person.displayName,
        role: "MEMBER",
        disabledAt: null,
        passwordHash: demoPasswordHash,
      });
      db.teamMembers.push({
        teamId: team.id,
        userId,
        jobTitle: person.jobTitle,
      });
      db.projectMembers.push({
        projectId,
        userId,
        preset,
        permissions: presets[preset],
        version: 1,
      });
      db.projectTeamMembers.push({ projectTeamId: pair.id, userId });
    }
  }
  expandDirectory(db, demoPasswordHash);
  enrichWorkspace(db, now);
  return db;
}
