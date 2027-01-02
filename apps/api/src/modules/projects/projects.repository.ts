import type { Db } from "../../database/schema";
import { visibleProjects } from "../auth/auth.repository";
import { find, type Context } from "../../hooks/authorize";

export function projectDetail(ctx: Context, projectId: string) {
  return find(
    visibleProjects(ctx.db, ctx.user, true).find((p) => p.id === projectId),
  );
}

/** IDs of every project-team pair that belongs to the project. */
export const projectPairIds = (db: Db, projectId: string) =>
  new Set(
    db.projectTeams
      .filter((pair) => pair.projectId === projectId)
      .map((pair) => pair.id),
  );
