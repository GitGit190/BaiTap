import { z } from "zod";
import { id, text } from "@colen/shared";
import { P, pageFields, paginate, type Endpoint } from "../../hooks/authorize";

export function auditRoutes(route: Endpoint) {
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
