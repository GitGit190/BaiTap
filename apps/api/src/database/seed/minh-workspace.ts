import { createHash, randomUUID } from "node:crypto";
import { presets, type Sprint, type TaskRecord } from "@colen/shared";
import { newTask } from "../../modules/tasks/tasks.service";
import type { Db } from "../schema";

type WorkItem = {
  title: string;
  description: string;
  placement: "active" | "planned" | "backlog";
  progress?: readonly (readonly [
    dayOffset: number,
    status: TaskRecord["status"],
  ])[];
  note: string;
};

const scenarios = [
  {
    projectKey: "ATLAS",
    team: "secondary",
    focus: "Account handoff",
    work: [
      {
        title: "Restore the intended page after session expiry",
        description:
          "Return signed-in customers to the report they originally opened. Keep the return path inside the portal.",
        placement: "active",
        progress: [
          [-4, "IN_PROGRESS"],
          [-2, "DONE"],
        ],
        note: "Verified from a saved link with an expired session. The report opens after sign-in.",
      },
      {
        title: "Preserve the profile draft on a failed save",
        description:
          "Keep editable values after a temporary API error. Confirm a second submit saves the same draft.",
        placement: "active",
        progress: [
          [-3, "IN_PROGRESS"],
          [-2, "DONE"],
          [-1, "IN_PROGRESS"],
        ],
        note: "Reopened after QA reproduced a draft reset when the server returns a conflict.",
      },
      {
        title: "Verify account updates on mobile",
        description:
          "Check email validation and duplicate-email feedback at 390 px.",
        placement: "active",
        progress: [[-2, "IN_REVIEW"]],
        note: "The empty and duplicate email cases are ready for a second pass.",
      },
      {
        title: "Add an empty state for customer reports",
        description:
          "Give an account with no reports a clear next action without implying missing access.",
        placement: "planned",
        note: "Design has supplied the empty and restricted variants.",
      },
      {
        title: "Track recurring sign-in redirects",
        description:
          "Collect the scenarios that lead to repeated redirects and group them by cause.",
        placement: "backlog",
        note: "Keep this in Backlog until support confirms the frequency.",
      },
    ],
  },
  {
    projectKey: "PULSE",
    team: "primary",
    focus: "Triage queue",
    work: [
      {
        title: "Keep incident filters on a shared URL",
        description:
          "Persist severity and owner filters in the URL so the on-call handoff opens the same queue.",
        placement: "active",
        progress: [
          [-4, "IN_PROGRESS"],
          [-3, "DONE"],
        ],
        note: "The link now restores both filters when opened in a fresh tab.",
      },
      {
        title: "Expose delayed queue refresh",
        description:
          "Show when the incident list last updated and let the operator retry a failed refresh.",
        placement: "active",
        progress: [[-2, "IN_PROGRESS"]],
        note: "The network error case works. Next step is checking the stale-data timing.",
      },
      {
        title: "Confirm severity ordering across pages",
        description:
          "Verify that priority ordering is stable when incidents with the same severity are added.",
        placement: "active",
        progress: [[-1, "IN_REVIEW"]],
        note: "QA has a fixture with 45 incidents and several equal timestamps.",
      },
      {
        title: "Summarize the weekly incident handoff",
        description:
          "Summarize unresolved incidents and show the next owner for each.",
        placement: "planned",
        note: "Group unresolved incidents by owner before composing the summary.",
      },
      {
        title: "Review duplicate alert deduplication",
        description:
          "Find alert rules that generate repeated entries for one incident.",
        placement: "backlog",
        note: "Waiting for a second week of alert samples.",
      },
    ],
  },
  {
    projectKey: "ORBIT",
    team: "secondary",
    focus: "Partner exports",
    work: [
      {
        title: "Validate partner export column mapping",
        description:
          "Export the agreed partner fields in contract order, including optional values.",
        placement: "active",
        progress: [
          [-4, "IN_PROGRESS"],
          [-3, "DONE"],
        ],
        note: "The staging export matches the sample agreed with the integration team.",
      },
      {
        title: "Handle retry after an expired download",
        description:
          "Generate a new download link while leaving the existing export record intact.",
        placement: "active",
        progress: [[-2, "IN_PROGRESS"]],
        note: "The download expiry case is reproducible with the short-lived staging link.",
      },
      {
        title: "Review partner permission checks",
        description:
          "Verify that a partner cannot read another partner's export from a shared deep link.",
        placement: "active",
        progress: [[-1, "IN_REVIEW"]],
        note: "Added a second partner account to the review checklist.",
      },
      {
        title: "Schedule exports in the partner time zone",
        description:
          "Record the selected time zone and review daylight-saving boundary cases.",
        placement: "planned",
        note: "Confirm whether each partner can override the account default.",
      },
      {
        title: "Compare monthly export sizes",
        description:
          "Collect export sizes before choosing retention and compression defaults.",
        placement: "backlog",
        note: "Collect samples after the first month-end run.",
      },
    ],
  },
] as const satisfies readonly {
  projectKey: string;
  team: "primary" | "secondary";
  focus: string;
  work: readonly WorkItem[];
}[];

function demoId(pairId: string, index: number) {
  const bytes = createHash("sha256")
    .update(`colen:minh:${pairId}:${index}`)
    .digest("hex");
  return `${bytes.slice(0, 8)}-${bytes.slice(8, 12)}-5${bytes.slice(13, 16)}-8${bytes.slice(17, 20)}-${bytes.slice(20, 32)}`;
}

export function enrichMinhWorkspace(db: Db, now: number) {
  const minh = db.users.find(
    (user) =>
      user.email === "minh@colen.test" &&
      user.role === "MEMBER" &&
      !user.disabledAt,
  );
  if (!minh) return;
  const teams = db.teamMembers
    .filter((member) => member.userId === minh.id)
    .map((member) => member.teamId);
  const primary =
    teams.find((id) =>
      db.teams.some((team) => team.id === id && team.name === "Web"),
    ) ?? teams[0];
  const secondary = teams.find((id) => id !== primary);
  const day = (offset: number) =>
    new Date(now + offset * 86_400_000).toISOString();
  const audit = (
    pair: Db["projectTeams"][number],
    entityType: string,
    entityId: string,
    action: string,
    actorId: string,
    at: string,
    after: Record<string, unknown>,
    before: Record<string, unknown> | null = null,
  ) =>
    db.auditLogs.push({
      id: randomUUID(),
      actorId,
      projectId: pair.projectId,
      projectTeamId: pair.id,
      action,
      entityType,
      entityId,
      at,
      before,
      after,
      requestId: "demo-minh",
    });

  for (const scenario of scenarios) {
    const project = db.projects.find(
      (record) => record.key === scenario.projectKey && !record.archivedAt,
    );
    const teamId = scenario.team === "primary" ? primary : secondary;
    if (!project || !teamId) continue;
    let pair = db.projectTeams.find(
      (record) => record.projectId === project.id && record.teamId === teamId,
    );
    if (!pair) {
      pair = { id: randomUUID(), projectId: project.id, teamId };
      db.projectTeams.push(pair);
    }
    const projectTeam = pair;
    const roster = db.teamMembers.filter(
      (member) => member.teamId === teamId && member.userId !== minh.id,
    );
    const teammate = roster
      .map((member) =>
        db.users.find(
          (user) =>
            user.id === member.userId &&
            user.role === "MEMBER" &&
            !user.disabledAt,
        ),
      )
      .find(Boolean);
    for (const member of teammate ? [minh, teammate] : [minh]) {
      const userId = member.id;
      if (
        !db.projectMembers.some(
          (record) =>
            record.projectId === project.id && record.userId === userId,
        )
      ) {
        db.projectMembers.push({
          projectId: project.id,
          userId,
          preset: "BASE_MEMBER",
          permissions: presets.BASE_MEMBER,
          version: 1,
        });
      }
      if (
        !db.projectTeamMembers.some(
          (record) =>
            record.projectTeamId === projectTeam.id && record.userId === userId,
        )
      ) {
        db.projectTeamMembers.push({ projectTeamId: projectTeam.id, userId });
      }
    }
    const remaining = scenario.work
      .map((item, index) => ({ item: item as WorkItem, index }))
      .filter(
        ({ index }) =>
          !db.tasks.some((task) => task.id === demoId(projectTeam.id, index)),
      );
    if (!remaining.length) continue;
    const sprints = db.sprints.filter(
      (sprint) => sprint.projectTeamId === projectTeam.id,
    );
    function findOrAddSprint(state: "ACTIVE" | "PLANNED") {
      const existing = sprints.find((sprint) => sprint.state === state);
      if (existing) return existing;
      const active = state === "ACTIVE";
      const sprint: Sprint = {
        id: randomUUID(),
        projectTeamId: projectTeam.id,
        name: scenario.focus + (active ? " · Current" : " · Follow-up"),
        state,
        position: Math.max(-1, ...sprints.map((sprint) => sprint.position)) + 1,
        plannedStart: day(active ? -6 : 8).slice(0, 10),
        plannedEnd: day(active ? 7 : 21).slice(0, 10),
        startedAt: active ? day(-6) : null,
        completedAt: null,
        version: 1,
      };
      sprints.push(sprint);
      db.sprints.push(sprint);
      return sprint;
    }
    const active = findOrAddSprint("ACTIVE");
    const planned = findOrAddSprint("PLANNED");
    for (const { item, index } of remaining) {
      const sprintId =
        item.placement === "active"
          ? active.id
          : item.placement === "planned"
            ? planned.id
            : null;
      const task = newTask(project, projectTeam.id, minh.id, day(-5), {
        title: item.title,
        description: item.description,
        sprintId,
        assigneeId: index === 2 && teammate ? teammate.id : minh.id,
        dueDate: day([-2, -1, 1, 12, 7][index]).slice(0, 10),
        priority: index === 1 ? "HIGHEST" : index < 3 ? "HIGH" : "MEDIUM",
      });
      task.id = demoId(projectTeam.id, index);
      db.tasks.push(task);
      const state = () => ({
        projectTeamId: projectTeam.id,
        status: task.status,
        sprintId,
        deleted: false,
      });
      db.taskEvents.push({
        taskId: task.id,
        actorId: minh.id,
        at: task.createdAt,
        kind: "CREATED",
        revision: db.revision,
        seq: db.taskEvents.length,
        before: null,
        after: state(),
      });
      audit(
        projectTeam,
        "task",
        task.id,
        "task.created",
        minh.id,
        task.createdAt,
        { code: task.code, title: task.title },
      );
      for (const [offset, nextStatus] of item.progress ?? []) {
        const before = state();
        task.status = nextStatus;
        task.version++;
        task.updatedAt = day(offset);
        db.taskEvents.push({
          taskId: task.id,
          actorId: minh.id,
          at: task.updatedAt,
          kind: "STATUS_CHANGED",
          revision: db.revision,
          seq: db.taskEvents.length,
          before,
          after: state(),
        });
        audit(
          projectTeam,
          "task",
          task.id,
          "task.statusChanged",
          minh.id,
          task.updatedAt,
          state(),
          before,
        );
      }
      const authorId = teammate?.id ?? minh.id;
      const comment = {
        id: randomUUID(),
        taskId: task.id,
        authorId,
        body: item.note,
        createdAt: day(-1),
        deletedAt: null,
        deletedBy: null,
      };
      db.comments.push(comment);
      audit(
        projectTeam,
        "comment",
        comment.id,
        "comment.added",
        authorId,
        comment.createdAt,
        { taskId: task.id },
      );
    }
  }
}
