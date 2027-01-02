import { randomUUID as uuid } from "node:crypto";
import { z } from "zod";
import { avatarIdValueSchema, id, projectSchema } from "@colen/shared";
import { visibleProjects } from "../auth/auth.repository";
import { ensure, find, P, type Endpoint } from "../../hooks/authorize";
import { projectDetail, projectPairIds } from "./projects.repository";

const projectBody = z.strictObject({
  key: projectSchema.shape.key,
  name: projectSchema.shape.name,
  avatarId: avatarIdValueSchema.optional(),
  description: projectSchema.shape.description.optional(),
});

export function projectRoutes(route: Endpoint) {
  route("GET", "/projects", (ctx) => visibleProjects(ctx.db, ctx.user));
  route("GET", P, (ctx) => projectDetail(ctx, ctx.project().id));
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
      return projectDetail(ctx, p.id);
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
      const pairIds = projectPairIds(ctx.db, p.id);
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
    return projectDetail(ctx, p.id);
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
    return projectDetail(ctx, p.id);
  });
  route("GET", P + "/teams", (ctx) => projectDetail(ctx, ctx.project().id).teams);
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
}
