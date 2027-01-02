import { z } from "zod";
import { id, presets } from "@colen/shared";
import {
  C,
  ensure,
  find,
  P,
  person,
  type Context,
  type Endpoint,
} from "../../hooks/authorize";
import {
  checkDelegation,
  checkPermissions,
  permissionsBody,
} from "../permissions/permissions.service";
import { eligible } from "../tasks/tasks.service";
import type { Db } from "../../database/schema";

function asMember(db: Db, m: Db["projectMembers"][number]) {
  const { preset, permissions, version } = m;
  return {
    user: person(find(db.users.find((u) => u.id === m.userId))),
    preset,
    permissions,
    version,
  };
}

/** Finds the pair membership from the URL and the active tasks it holds. */
function assignedWork(ctx: Context) {
  const pair = ctx.pair();
  const { userId } = ctx.params;
  const membership = find(
    ctx.db.projectTeamMembers.find(
      (m) => m.userId === userId && m.projectTeamId === pair.id,
    ),
  );
  const tasks = ctx.db.tasks.filter(
    (task) =>
      task.projectTeamId === pair.id &&
      !task.deletedAt &&
      task.assigneeId === userId,
  );
  return { pair, membership, tasks };
}

export function projectMemberRoutes(route: Endpoint) {
  route("GET", P + "/members", (ctx) => {
    const p = ctx.project(ctx.params.projectId, "MANAGE_PERMISSIONS");
    const visibleTeams = new Map(
      ctx.allowed
        .filter((pair) => pair.projectId === p.id)
        .map((pair) => [pair.id, pair.teamId]),
    );
    const teamsByUser = new Map<string, string[]>();
    for (const membership of ctx.db.projectTeamMembers) {
      const teamId = visibleTeams.get(membership.projectTeamId);
      if (!teamId) continue;
      const teams = teamsByUser.get(membership.userId) ?? [];
      teams.push(teamId);
      teamsByUser.set(membership.userId, teams);
    }
    return ctx.db.projectMembers
      .filter((m) => m.projectId === p.id)
      .map((m) => ({
        ...asMember(ctx.db, m),
        teamIds: teamsByUser.get(m.userId) ?? [],
      }));
  });
  route(
    "POST",
    P + "/members",
    (ctx) => {
      ctx.admin();
      const projectId = ctx.project().id;
      const input = permissionsBody
        .partial({ permissions: true })
        .extend({ userId: id })
        .parse(ctx.req.body);
      const { userId, preset } = input;
      find(
        ctx.db.users.find(
          (u) => u.id === userId && u.role === "MEMBER" && !u.disabledAt,
        ),
      );
      ensure(
        !ctx.db.projectMembers.some(
          (m) => m.userId === userId && m.projectId === projectId,
        ),
        409,
        "ALREADY_MEMBER",
      );
      const member = {
        projectId,
        userId,
        preset,
        permissions: input.permissions ?? presets[preset],
        version: 1,
      };
      checkPermissions(member.permissions);
      ctx.db.projectMembers.push(member);
      ctx.audit("project.memberAdded", userId, null, member);
      return asMember(ctx.db, member);
    },
    201,
  );
  route("PUT", P + "/members/:userId/permissions", (ctx) => {
    const { projectId, userId } = ctx.params;
    ctx.project(projectId, "MANAGE_PERMISSIONS");
    const input = permissionsBody.parse(ctx.req.body);
    const get = (uid: string) =>
      find(
        ctx.db.projectMembers.find(
          (m) => m.projectId === projectId && m.userId === uid,
        ),
      );
    const target = get(userId);
    if (ctx.user.role !== "ADMIN")
      checkDelegation(get(ctx.user.id), target, input);
    checkPermissions(input.permissions);
    ctx.version(target);
    ctx.audit("project.permissionsChanged", userId, target, {
      ...target,
      ...input,
      version: target.version + 1,
    });
    Object.assign(target, input);
    target.version++;
    return asMember(ctx.db, target);
  });
  route("GET", C + "/members", (ctx) => {
    const pair = ctx.pair("VIEW_TASK");
    return ctx.db.users
      .filter(
        (u) =>
          !u.disabledAt &&
          ctx.db.projectTeamMembers.some(
            (m) => m.userId === u.id && m.projectTeamId === pair.id,
          ),
      )
      .map(person);
  });
  route("PUT", C + "/members/:userId", (ctx) => {
    ctx.admin();
    const pair = ctx.pair(),
      { userId } = ctx.params;
    const user = find(
      ctx.db.users.find((u) => u.id === userId && !u.disabledAt),
    );
    ensure(
      ctx.db.teamMembers.some(
        (m) => m.teamId === pair.teamId && m.userId === userId,
      ) &&
        ctx.db.projectMembers.some(
          (m) => m.projectId === pair.projectId && m.userId === userId,
        ),
      422,
      "MEMBERSHIP_REQUIRED",
    );
    if (
      !ctx.db.projectTeamMembers.some(
        (m) => m.projectTeamId === pair.id && m.userId === userId,
      )
    ) {
      ctx.db.projectTeamMembers.push({ projectTeamId: pair.id, userId });
      ctx.audit(
        "team.memberAdded",
        userId,
        null,
        { userId },
        pair.projectId,
        pair.id,
      );
    }
    return person(user);
  });
  route("GET", C + "/members/:userId/impact", (ctx) => {
    ctx.admin();
    return { assignedCount: assignedWork(ctx).tasks.length };
  });
  route(
    "POST",
    C + "/members/:userId/remove",
    (ctx) => {
      ctx.admin();
      const { pair, membership, tasks } = assignedWork(ctx);
      const { userId } = ctx.params;
      const { replacementId } = z
        .strictObject({ replacementId: id.nullable() })
        .parse(ctx.req.body);
      if (replacementId)
        ensure(
          replacementId !== userId && eligible(ctx.db, pair.id, replacementId),
          422,
          "ASSIGNEE_OUTSIDE_TEAM",
        );
      for (const task of tasks) {
        ctx.audit(
          "task.assigned",
          task.id,
          { assigneeId: userId },
          { assigneeId: replacementId },
          pair.projectId,
          pair.id,
        );
        task.assigneeId = replacementId;
        task.version++;
        task.updatedAt = ctx.now;
      }
      ctx.db.projectTeamMembers = ctx.db.projectTeamMembers.filter(
        (m) => m !== membership,
      );
      ctx.audit(
        "team.memberRemoved",
        userId,
        membership,
        { replacementId },
        pair.projectId,
        pair.id,
      );
    },
    204,
  );
}
