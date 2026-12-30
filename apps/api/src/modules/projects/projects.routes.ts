import { hash } from "argon2";
import { randomUUID as uuid } from "node:crypto";
import { z } from "zod";
import {
  id,
  loginSchema,
  projectSchema,
  teamSchema,
  avatarIdValueSchema,
  userSchema,
  role,
  text,
  presets,
} from "@colen/shared";
import { visibleProjects, publicUser } from "../auth/auth.repository";
import {
  ensure,
  find,
  P,
  C,
  paginate,
  pageFields,
  person,
  type Endpoint,
  type Context,
} from "../../hooks/authorize";
import {
  checkDelegation,
  checkPermissions,
  permissionsBody,
} from "../permissions/permissions.service";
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
function detail(ctx: Context, projectId: string) {
  return find(
    visibleProjects(ctx.db, ctx.user, true).find((p) => p.id === projectId),
  );
}
const projectBody = z.strictObject({
  key: projectSchema.shape.key,
  name: projectSchema.shape.name,
  avatarId: avatarIdValueSchema.optional(),
  description: projectSchema.shape.description.optional(),
});
const teamBody = z.strictObject({
  name: teamSchema.shape.name,
  type: teamSchema.shape.type,
  avatarId: avatarIdValueSchema.optional(),
  description: teamSchema.shape.description,
});

function removeTeamMember(ctx: Context, member: Db["teamMembers"][number]) {
  const { teamId, userId } = member;
  ensure(
    !ctx.db.projectTeamMembers.some(
      (m) =>
        m.userId === userId &&
        ctx.allowed.some(
          (p) => p.id === m.projectTeamId && p.teamId === teamId,
        ),
    ),
    409,
    "MEMBER_IN_PROJECT",
  );
  ctx.db.teamMembers = ctx.db.teamMembers.filter((m) => m !== member);
  ctx.audit("team.memberRemoved", teamId, member, null);
}

export function projectRoutes(route: Endpoint) {
  route("GET", "/me/teams", (ctx) => {
    const teamIds = new Set(
      ctx.db.teamMembers
        .filter((member) => member.userId === ctx.user.id)
        .map((member) => member.teamId),
    );
    return ctx.db.teams.filter((team) => teamIds.has(team.id));
  });
  route("GET", "/directory/users", (ctx) => {
    ctx.admin();
    const filters = z
      .object({
        ...pageFields,
        q: z.string().trim().max(254).optional(),
        role: role.optional(),
      })
      .parse(ctx.req.query);
    const search = filters.q?.toLowerCase();
    const matches = ctx.db.users.filter(
      (user) =>
        (!filters.role || user.role === filters.role) &&
        (!search ||
          user.displayName.toLowerCase().includes(search) ||
          user.email.toLowerCase().includes(search)),
    );
    const page = paginate(matches, filters);
    return { ...page, items: page.items.map(publicUser) };
  });
  route("GET", "/directory/teams", (ctx) => {
    ctx.admin();
    const filters = z
      .object({ ...pageFields, teamId: id.optional() })
      .parse(ctx.req.query);
    const page = paginate(
      ctx.db.teams.filter(
        (team) => !filters.teamId || team.id === filters.teamId,
      ),
      filters,
    );
    const people = new Map(
      ctx.db.users.map((user) => [user.id, user.displayName]),
    );
    return {
      ...page,
      items: page.items.map((team) => ({
        ...team,
        members: ctx.db.teamMembers
          .filter((member) => member.teamId === team.id)
          .map((member) => ({
            userId: member.userId,
            displayName: people.get(member.userId)!,
            jobTitle: member.jobTitle,
          })),
      })),
    };
  });
  route("GET", "/users", (ctx) => {
    ctx.admin();
    return ctx.db.users.map(publicUser);
  });
  route(
    "POST",
    "/users",
    async (ctx) => {
      ctx.admin();
      const {
        email,
        password,
        displayName,
        role: systemRole,
      } = loginSchema.extend({ displayName: text, role }).parse(ctx.req.body);
      ensure(!ctx.db.users.some((u) => u.email === email), 409, "EMAIL_IN_USE");
      const user = {
        id: uuid(),
        email,
        displayName,
        role: systemRole,
        disabledAt: null,
        passwordHash: await hash(password),
      };
      ctx.db.users.push(user);
      ctx.audit("user.created", user.id, null, publicUser(user));
      return publicUser(user);
    },
    201,
  );
  route("PATCH", "/users/:userId", (ctx) => {
    ctx.admin();
    const input = userSchema
      .pick({ displayName: true, role: true })
      .extend({ email: loginSchema.shape.email, disabled: z.boolean() })
      .partial()
      .refine((v) => Object.keys(v).length > 0)
      .parse(ctx.req.body);
    const user = find(ctx.db.users.find((u) => u.id === ctx.params.userId));
    const before = publicUser(user);
    if (input.email !== undefined) {
      ensure(
        !ctx.db.users.some(
          (other) =>
            other.id !== user.id && other.email.toLowerCase() === input.email,
        ),
        409,
        "EMAIL_IN_USE",
      );
      user.email = input.email;
    }
    if (input.role !== undefined) {
      const isLastActiveAdmin =
        user.role === "ADMIN" &&
        !user.disabledAt &&
        !ctx.db.users.some(
          (other) =>
            other.id !== user.id && other.role === "ADMIN" && !other.disabledAt,
        );
      ensure(input.role !== "MEMBER" || !isLastActiveAdmin, 409, "LAST_ADMIN");
      user.role = input.role;
    }
    if (input.disabled !== undefined && input.disabled !== !!user.disabledAt) {
      ensure(!input.disabled || user.id !== ctx.user.id, 409, "SELF_DISABLE");
      user.disabledAt = input.disabled ? ctx.now : null;
      if (input.disabled)
        for (const s of ctx.db.sessions)
          if (s.userId === user.id) s.revokedAt = ctx.now;
    }
    if (input.displayName) user.displayName = input.displayName;
    ctx.audit("user.updated", user.id, before, publicUser(user));
    return publicUser(user);
  });
  route("GET", "/projects", (ctx) => visibleProjects(ctx.db, ctx.user));
  route("GET", P, (ctx) => detail(ctx, ctx.project().id));
  route(
    "POST",
    "/projects",
    (ctx) => {
      ctx.admin();
      const input = projectBody.parse(ctx.req.body);
      ensure(
        !ctx.db.projects.some((p) => p.key === input.key),
        409,
        "KEY_IN_USE",
      );
      const p = {
        ...input,
        id: uuid(),
        avatarId: input.avatarId ?? "avatar-01",
        description: input.description ?? null,
        archivedAt: null,
        nextTaskNumber: 1,
      };
      ctx.db.projects.push(p);
      ctx.audit("project.created", p.id, null, p, p.id);
      return detail(ctx, p.id);
    },
    201,
  );
  route("PATCH", P, (ctx) => {
    ctx.admin();
    const p = ctx.project(),
      input = projectBody
        .partial()
        .refine((v) => Object.keys(v).length > 0)
        .parse(ctx.req.body);
    if (input.key && input.key !== p.key) {
      ensure(
        !ctx.db.projects.some((x) => x.id !== p.id && x.key === input.key),
        409,
        "KEY_IN_USE",
      );
      const oldPrefix = p.key + "-";
      const pairIds = new Set(
        ctx.db.projectTeams
          .filter((pair) => pair.projectId === p.id)
          .map((pair) => pair.id),
      );
      for (const task of ctx.db.tasks) {
        if (
          pairIds.has(task.projectTeamId) &&
          task.code.startsWith(oldPrefix)
        ) {
          task.code = input.key + "-" + task.code.slice(oldPrefix.length);
        }
      }
    }
    ctx.audit("project.updated", p.id, p, { ...p, ...input });
    Object.assign(p, input);
    return detail(ctx, p.id);
  });
  route("POST", P + "/archive", (ctx) => {
    ctx.admin();
    const p = ctx.project();
    ensure(
      !ctx.db.sprints.some(
        (s) =>
          s.state === "ACTIVE" &&
          ctx.allowed.some(
            (t) => t.projectId === p.id && t.id === s.projectTeamId,
          ),
      ),
      409,
      "ACTIVE_SPRINT_EXISTS",
    );
    p.archivedAt = ctx.now;
    ctx.audit(
      "project.archived",
      p.id,
      { archivedAt: null },
      { archivedAt: ctx.now },
    );
    return detail(ctx, p.id);
  });
  route("GET", "/teams", (ctx) => {
    ctx.admin();
    return ctx.db.teams;
  });
  route(
    "POST",
    "/teams",
    (ctx) => {
      ctx.admin();
      const input = teamBody.parse(ctx.req.body);
      const t = {
        ...input,
        id: uuid(),
        avatarId: input.avatarId ?? "avatar-01",
      };
      ctx.db.teams.push(t);
      ctx.audit("team.created", t.id, null, t);
      return t;
    },
    201,
  );
  route("PATCH", "/teams/:teamId", (ctx) => {
    ctx.admin();
    const t = find(ctx.db.teams.find((x) => x.id === ctx.params.teamId)),
      data = teamBody
        .partial()
        .refine((v) => Object.keys(v).length > 0)
        .parse(ctx.req.body);
    ctx.audit("team.updated", t.id, t, { ...t, ...data });
    Object.assign(t, data);
    return t;
  });
  route(
    "DELETE",
    "/teams/:teamId",
    (ctx) => {
      ctx.admin();
      const team = find(ctx.db.teams.find((t) => t.id === ctx.params.teamId));
      ensure(
        !ctx.db.projectTeams.some((pair) => pair.teamId === team.id),
        409,
        "TEAM_IN_PROJECT",
      );
      ctx.db.teamMembers = ctx.db.teamMembers.filter(
        (m) => m.teamId !== team.id,
      );
      ctx.db.teams = ctx.db.teams.filter((t) => t.id !== team.id);
      ctx.audit("team.deleted", team.id, team, null);
    },
    204,
  );
  route("GET", "/teams/:teamId/members", (ctx) => {
    ctx.admin();
    const team = find(ctx.db.teams.find((g) => g.id === ctx.params.teamId));
    return ctx.db.teamMembers.filter((m) => m.teamId === team.id);
  });
  route(
    "POST",
    "/teams/:teamId/members",
    (ctx) => {
      ctx.admin();
      const { teamId } = ctx.params;
      find(ctx.db.teams.find((team) => team.id === teamId));
      const { action, userIds } = z
        .strictObject({
          action: z.enum(["add", "remove"]),
          userIds: z.array(id).min(1),
        })
        .parse(ctx.req.body);
      const current = new Map(
        ctx.db.teamMembers
          .filter((member) => member.teamId === teamId)
          .map((member) => [member.userId, member]),
      );
      for (const userId of new Set(userIds)) {
        const member = current.get(userId);
        if (action === "remove") {
          if (member) removeTeamMember(ctx, member);
        } else if (!member) {
          find(
            ctx.db.users.find((user) => user.id === userId && !user.disabledAt),
          );
          const data = { teamId, userId, jobTitle: null };
          ctx.db.teamMembers.push(data);
          ctx.audit("team.memberSet", teamId, null, data);
        }
      }
    },
    204,
  );
  const roster = "/teams/:teamId/members/:userId";
  route("PUT", roster, (ctx) => {
    ctx.admin();
    const { teamId, userId } = ctx.params;
    find(ctx.db.teams.find((x) => x.id === teamId));
    find(ctx.db.users.find((x) => x.id === userId && !x.disabledAt));
    const data = {
      teamId,
      userId,
      ...z.strictObject({ jobTitle: text.nullable() }).parse(ctx.req.body),
    };
    const old = ctx.db.teamMembers.find(
      (m) => m.teamId === teamId && m.userId === userId,
    );
    ctx.audit("team.memberSet", teamId, old ?? null, data);
    if (old) Object.assign(old, data);
    else ctx.db.teamMembers.push(data);
    return data;
  });
  route(
    "DELETE",
    roster,
    (ctx) => {
      ctx.admin();
      const { teamId, userId } = ctx.params;
      const old = find(
        ctx.db.teamMembers.find(
          (m) => m.teamId === teamId && m.userId === userId,
        ),
      );
      removeTeamMember(ctx, old);
    },
    204,
  );
  route("GET", P + "/teams", (ctx) => detail(ctx, ctx.project().id).teams);
  route(
    "POST",
    P + "/teams",
    (ctx) => {
      ctx.admin();
      const projectId = ctx.project().id,
        { teamId } = z.strictObject({ teamId: id }).parse(ctx.req.body);
      const { name, type, avatarId } = find(
        ctx.db.teams.find((t) => t.id === teamId),
      );
      ensure(
        !ctx.allowed.some(
          (t) => t.projectId === projectId && t.teamId === teamId,
        ),
        409,
        "TEAM_ALREADY_LINKED",
      );
      const pair = { id: uuid(), projectId, teamId };
      ctx.db.projectTeams.push(pair);
      ctx.audit(
        "project.teamLinked",
        projectId,
        null,
        pair,
        projectId,
        pair.id,
      );
      return { ...pair, name, type, avatarId };
    },
    201,
  );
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
  for (const remove of [false, true])
    route(
      remove ? "POST" : "GET",
      C + "/members/:userId/" + (remove ? "remove" : "impact"),
      (ctx) => {
        ctx.admin();
        const pair = ctx.pair(),
          { userId } = ctx.params;
        const membership = find(
          ctx.db.projectTeamMembers.find(
            (m) => m.userId === userId && m.projectTeamId === pair.id,
          ),
        );
        const tasks = ctx.db.tasks.filter(
          (t) =>
            t.projectTeamId === pair.id &&
            !t.deletedAt &&
            t.assigneeId === userId,
        );
        if (!remove) return { assignedCount: tasks.length };
        const { replacementId } = z
          .strictObject({ replacementId: id.nullable() })
          .parse(ctx.req.body);
        if (replacementId)
          ensure(
            replacementId !== userId &&
              ctx.db.users.some(
                (u) => u.id === replacementId && !u.disabledAt,
              ) &&
              ctx.db.projectTeamMembers.some(
                (m) =>
                  m.userId === replacementId && m.projectTeamId === pair.id,
              ),
            422,
            "ASSIGNEE_OUTSIDE_TEAM",
          );
        for (const t of tasks) {
          ctx.audit(
            "task.assigned",
            t.id,
            { assigneeId: userId },
            { assigneeId: replacementId },
            pair.projectId,
            pair.id,
          );
          t.assigneeId = replacementId;
          t.version++;
          t.updatedAt = ctx.now;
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
      remove ? 204 : 200,
    );
  route("GET", P + "/audit-logs", (ctx) => {
    const p = ctx.project(ctx.params.projectId, "VIEW_AUDIT");
    const q = z
      .strictObject({
        ...pageFields,
        action: text.optional(),
        actorId: id.optional(),
      })
      .parse(ctx.req.query);
    const entries = ctx.db.auditLogs.filter(
      (l) =>
        l.projectId === p.id &&
        (!l.projectTeamId ||
          ctx.allowed.some((t) => t.id === l.projectTeamId)) &&
        (!q.actorId || l.actorId === q.actorId) &&
        (!q.action || l.action === q.action),
    );
    const visible = entries
      .filter((entry) => {
        if (!entry.projectTeamId) return true;
        const kind = entry.entityType;
        if (
          (kind === "task" || kind === "comment") &&
          !ctx.can(p.id, "VIEW_TASK")
        )
          return false;
        if (kind === "sprint" && !ctx.can(p.id, "VIEW_SPRINT")) return false;
        return true;
      })
      .map((entry) => {
        if (
          entry.action === "task.moved" &&
          !ctx.allowed.some((t) => t.id === entry.before?.projectTeamId)
        )
          return { ...entry, before: null };
        return entry;
      });
    return paginate(visible.reverse(), q);
  });
}
