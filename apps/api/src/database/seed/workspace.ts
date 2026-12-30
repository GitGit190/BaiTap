import { randomUUID as uuid } from "node:crypto";
import { presets, priority, status } from "@colen/shared";
import { newTask } from "../../modules/tasks/tasks.service";
import type { Db } from "../schema";
import { enrichMinhWorkspace } from "./minh-workspace";
import { demoJobTitle } from "./people";

const projects = [
  {
    key: "ATLAS",
    name: "Atlas Customer Portal",
    teams: ["Web", "Mobile", "Design Systems"],
  },
  {
    key: "PULSE",
    name: "Pulse Operations",
    teams: ["Platform", "Analytics", "Quality"],
  },
  {
    key: "ORBIT",
    name: "Orbit Partner Hub",
    teams: ["Mobile", "Integrations", "Growth"],
  },
];
const work = [
  [
    "Review the onboarding flow",
    "Confirm the happy path and capture missing states.",
  ],
  [
    "Add validation for empty inputs",
    "Show a clear inline error and keep values entered in the form.",
  ],
  [
    "Investigate slow responses",
    "Record baseline timings and identify the slowest request.",
  ],
  [
    "Verify the release checklist",
    "Run the staging smoke tests and record any blockers.",
  ],
  [
    "Document the support workflow",
    "Describe how to reproduce and triage common issues.",
  ],
] as const;

export function enrichWorkspace(db: Db, now = Date.now()) {
  const reporter = db.users.find(
    (user) => user.role === "ADMIN" && !user.disabledAt,
  );
  if (!reporter)
    throw Error("An active administrator is required for demo tasks");
  const day = (offset: number) =>
    new Date(now + offset * 86_400_000).toISOString();
  const newPairs: Db["projectTeams"] = [];

  for (const spec of projects) {
    let project = db.projects.find((record) => record.key === spec.key);
    if (project && (project.name !== spec.name || project.archivedAt)) continue;
    if (!project) {
      project = {
        id: uuid(),
        key: spec.key,
        name: spec.name,
        avatarId: `avatar-${String((db.projects.length % 40) + 1).padStart(2, "0")}`,
        description: null,
        archivedAt: null,
        nextTaskNumber: 1,
      };
      db.projects.push(project);
    }
    const projectId = project.id;
    for (const name of spec.teams) {
      const team = db.teams.find((record) => record.name === name);
      if (!team) continue;
      let pair = db.projectTeams.find(
        (record) => record.projectId === projectId && record.teamId === team.id,
      );
      if (!pair) {
        pair = { id: uuid(), projectId, teamId: team.id };
        db.projectTeams.push(pair);
      }
      newPairs.push(pair);
    }
  }

  const newTeamIds = new Set(newPairs.map((pair) => pair.teamId));
  const rosterSize = new Map(db.teams.map((team) => [team.id, 0]));
  const memberships = new Map<string, Set<string>>();
  for (const member of db.teamMembers) {
    const teams = memberships.get(member.userId) ?? new Set<string>();
    teams.add(member.teamId);
    memberships.set(member.userId, teams);
    rosterSize.set(member.teamId, (rosterSize.get(member.teamId) ?? 0) + 1);
  }
  const activeMembers = db.users.filter(
    (user) => user.role === "MEMBER" && !user.disabledAt,
  );
  for (const user of db.users.filter((user) => user.role === "MEMBER")) {
    const teams = memberships.get(user.id) ?? new Set<string>();
    while (teams.size < 2) {
      const preferProject = ![...teams].some((id) => newTeamIds.has(id));
      const available = db.teams.filter((team) => !teams.has(team.id));
      const projectTeams = available.filter((team) => newTeamIds.has(team.id));
      const pool =
        preferProject && projectTeams.length ? projectTeams : available;
      const team = pool.reduce<Db["teams"][number] | undefined>(
        (least, candidate) =>
          !least || rosterSize.get(candidate.id)! < rosterSize.get(least.id)!
            ? candidate
            : least,
        undefined,
      );
      if (!team) break;
      db.teamMembers.push({
        teamId: team.id,
        userId: user.id,
        jobTitle: demoJobTitle(team.name, rosterSize.get(team.id)!),
      });
      teams.add(team.id);
      rosterSize.set(team.id, rosterSize.get(team.id)! + 1);
    }
    memberships.set(user.id, teams);
  }
  for (const pair of newPairs) {
    const members = activeMembers.filter((user) =>
      memberships.get(user.id)?.has(pair.teamId),
    );
    for (const user of members) {
      const userId = user.id;
      if (
        !db.projectMembers.some(
          (member) =>
            member.projectId === pair.projectId && member.userId === userId,
        )
      ) {
        db.projectMembers.push({
          projectId: pair.projectId,
          userId,
          preset: "BASE_MEMBER",
          permissions: presets.BASE_MEMBER,
          version: 1,
        });
      }
      if (
        !db.projectTeamMembers.some(
          (member) =>
            member.projectTeamId === pair.id && member.userId === userId,
        )
      ) {
        db.projectTeamMembers.push({ projectTeamId: pair.id, userId });
      }
    }
  }

  for (const project of db.projects.filter((project) => !project.archivedAt)) {
    for (const pair of db.projectTeams.filter(
      (pair) => pair.projectId === project.id,
    )) {
      const existing = db.tasks.filter(
        (task) => task.projectTeamId === pair.id && !task.deletedAt,
      ).length;
      if (existing >= 5) continue;
      let sprints = db.sprints.filter(
        (sprint) => sprint.projectTeamId === pair.id,
      );
      if (!sprints.length) {
        sprints = [0, 1].map((position) => ({
          id: uuid(),
          projectTeamId: pair.id,
          name: "Sprint 0" + (position + 1),
          position,
          state: position ? "PLANNED" : "ACTIVE",
          plannedStart: day(position ? 8 : -6).slice(0, 10),
          plannedEnd: day(position ? 21 : 7).slice(0, 10),
          startedAt: position ? null : day(-6),
          completedAt: null,
          version: 1,
        }));
        db.sprints.push(...sprints);
      }
      const users = new Set(
        db.projectTeamMembers
          .filter((member) => member.projectTeamId === pair.id)
          .map((member) => member.userId),
      );
      const assignees = activeMembers.filter((user) => users.has(user.id));
      const teamName =
        db.teams.find((team) => team.id === pair.teamId)?.name ?? project.name;
      const active = sprints.find((sprint) => sprint.state === "ACTIVE");
      const planned = sprints.find((sprint) => sprint.state === "PLANNED");
      for (let index = existing; index < 5; index++) {
        const [title, description] = work[index];
        const sprint = index < 3 ? active : index === 3 ? planned : undefined;
        const task = newTask(project, pair.id, reporter.id, day(-5), {
          title: teamName + " · " + title,
          description,
          priority: priority.options[index],
          dueDate: day(index - 1).slice(0, 10),
          assigneeId:
            assignees.length && index !== 4
              ? assignees[index % assignees.length].id
              : null,
          sprintId: sprint?.id ?? null,
        });
        db.tasks.push(task);
        const state = {
          projectTeamId: pair.id,
          sprintId: task.sprintId,
          status: task.status,
          deleted: false,
        };
        const created = {
          taskId: task.id,
          actorId: reporter.id,
          at: task.createdAt,
          kind: "CREATED",
          revision: db.revision,
          seq: db.taskEvents.length,
          before: null,
          after: state,
        };
        db.taskEvents.push(created);
        const next = status.options[(index + 1) % status.options.length];
        if (next !== "TODO" && sprint?.state !== "PLANNED") {
          task.status = next;
          task.updatedAt = day(-2);
          task.version++;
          db.taskEvents.push({
            ...created,
            at: task.updatedAt,
            kind: "STATUS_CHANGED",
            seq: db.taskEvents.length,
            before: state,
            after: { ...state, status: next },
          });
        }
      }
    }
  }

  enrichMinhWorkspace(db, now);

  return {
    projects: db.projects.length,
    teams: db.teams.length,
    tasks: db.tasks.filter((task) => !task.deletedAt).length,
    membersWithTwoTeams: db.users.filter(
      (user) => user.role === "MEMBER" && memberships.get(user.id)?.size === 2,
    ).length,
    members: db.users.filter((user) => user.role === "MEMBER").length,
  };
}
