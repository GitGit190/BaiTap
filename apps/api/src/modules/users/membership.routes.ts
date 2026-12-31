import { z } from "zod";
import {
  id,
  type MembershipImpact,
  type MembershipTarget,
} from "@colen/shared";
import {
  ensure,
  find,
  type Context,
  type Endpoint,
} from "../../hooks/authorize";
import { record } from "../tasks/tasks.service";

function impact(ctx: Context, target: MembershipTarget): MembershipImpact {
  ctx.admin();
  const { userId } = ctx.params;
  find(ctx.db.users.find((user) => user.id === userId));
  if (target.kind === "team") {
    find(
      ctx.db.teamMembers.find(
        (m) => m.teamId === target.id && m.userId === userId,
      ),
    );
  } else {
    ctx.project(target.id);
    find(
      ctx.db.projectMembers.find(
        (m) => m.projectId === target.id && m.userId === userId,
      ),
    );
  }
  const pairs = ctx.db.projectTeams.filter((pair) =>
    target.kind === "team"
      ? pair.teamId === target.id
      : pair.projectId === target.id,
  );
  const pairIds = new Set(pairs.map((pair) => pair.id));
  const tasks = ctx.db.tasks
    .filter(
      (task) =>
        pairIds.has(task.projectTeamId) &&
        task.assigneeId === userId &&
        !task.deletedAt,
    )
    .map((task) => {
      const pair = find(pairs.find((p) => p.id === task.projectTeamId));
      return {
        id: task.id,
        code: task.code,
        title: task.title,
        completed: task.status === "DONE",
        projectTeamId: task.projectTeamId,
        projectId: pair.projectId,
        teamName: find(ctx.db.teams.find((team) => team.id === pair.teamId))
          .name,
        projectName: find(
          ctx.db.projects.find((project) => project.id === pair.projectId),
        ).name,
      };
    });
  const projectIds = new Set(pairs.map((pair) => pair.projectId));
  const pairsById = new Map(ctx.db.projectTeams.map((pair) => [pair.id, pair]));
  const members = ctx.db.projectTeamMembers.flatMap((membership) => {
    const pair = find(pairsById.get(membership.projectTeamId));
    if (!projectIds.has(pair.projectId) || membership.userId === userId)
      return [];
    const user = find(ctx.db.users.find((u) => u.id === membership.userId));
    if (user.disabledAt) return [];
    const team = find(ctx.db.teams.find((t) => t.id === pair.teamId));
    const roster = find(
      ctx.db.teamMembers.find(
        (m) => m.teamId === team.id && m.userId === user.id,
      ),
    );
    return [
      {
        id: user.id,
        displayName: user.displayName,
        projectTeamId: pair.id,
        projectId: pair.projectId,
        teamName: team.name,
        projectName: find(
          ctx.db.projects.find((project) => project.id === pair.projectId),
        ).name,
        jobTitle: roster.jobTitle,
      },
    ];
  });
  return { tasks, members };
}

const removalSchema = z.strictObject({
  keepCompleted: z.boolean(),
  reassignOpen: z.boolean(),
  assignments: z.array(z.strictObject({ taskId: id, userId: id })),
});

export function membershipRoutes(route: Endpoint) {
  for (const kind of ["team", "project"] as const) {
    const path = "/users/:userId/" + kind + "-memberships/:" + kind + "Id";
    const target = (ctx: Context): MembershipTarget => ({
      kind,
      id: ctx.params[kind + "Id"],
    });
    route("GET", path + "/impact", (ctx) => impact(ctx, target(ctx)));
    route(
      "POST",
      path + "/remove",
      (ctx) => {
        const destination = target(ctx);
        const current = impact(ctx, destination);
        const input = removalSchema.parse(ctx.req.body);
        const assignments = new Map(
          input.assignments.map((item) => [item.taskId, item.userId]),
        );
        ensure(
          assignments.size === input.assignments.length,
          422,
          "INVALID_REQUEST",
        );
        const required = current.tasks.filter((task) =>
          task.completed ? !input.keepCompleted : input.reassignOpen,
        );
        for (const [taskId, userId] of assignments) {
          const task = find(required.find((item) => item.id === taskId));
          ensure(
            current.members.some(
              (member) =>
                member.projectId === task.projectId && member.id === userId,
            ),
            422,
            "ASSIGNEE_OUTSIDE_PROJECT",
          );
        }
        for (const task of current.tasks) {
          if (task.completed && input.keepCompleted) continue;
          const row = find(ctx.db.tasks.find((t) => t.id === task.id));
          const previous = { ...row };
          row.assigneeId = assignments.get(task.id) ?? null;
          record(ctx, row, previous, "assigned");
        }
        const userId = ctx.params.userId;
        const pairIds = new Set(
          ctx.db.projectTeams
            .filter((pair) =>
              kind === "team"
                ? pair.teamId === destination.id
                : pair.projectId === destination.id,
            )
            .map((pair) => pair.id),
        );
        ctx.db.projectTeamMembers = ctx.db.projectTeamMembers.filter(
          (m) => m.userId !== userId || !pairIds.has(m.projectTeamId),
        );
        if (kind === "team") {
          const previous = find(
            ctx.db.teamMembers.find(
              (m) => m.teamId === destination.id && m.userId === userId,
            ),
          );
          ctx.db.teamMembers = ctx.db.teamMembers.filter((m) => m !== previous);
          ctx.audit("team.memberRemoved", destination.id, previous, null);
        } else {
          const previous = find(
            ctx.db.projectMembers.find(
              (m) => m.projectId === destination.id && m.userId === userId,
            ),
          );
          ctx.db.projectMembers = ctx.db.projectMembers.filter(
            (m) => m !== previous,
          );
          ctx.audit(
            "project.memberRemoved",
            userId,
            previous,
            null,
            destination.id,
          );
        }
      },
      204,
    );
  }
}
