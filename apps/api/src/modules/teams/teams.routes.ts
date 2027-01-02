import { randomUUID as uuid } from "node:crypto";
import { z } from "zod";
import { avatarIdValueSchema, id, teamSchema, text } from "@colen/shared";
import {
  ensure,
  find,
  pageFields,
  paginate,
  type Context,
  type Endpoint,
} from "../../hooks/authorize";
import type { Db } from "../../database/schema";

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

export function teamRoutes(route: Endpoint) {
  route("GET", "/me/teams", (ctx) => {
    const teamIds = new Set(
      ctx.db.teamMembers
        .filter((member) => member.userId === ctx.user.id)
        .map((member) => member.teamId),
    );
    return ctx.db.teams.filter((team) => teamIds.has(team.id));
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
}
