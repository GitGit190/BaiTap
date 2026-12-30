import { randomUUID } from "node:crypto";
import {
  projectSchema,
  userSchema,
  permission,
  type Project,
  type User,
} from "@colen/shared";
import type { Db } from "../../database/schema";

export const publicUser = (record: Db["users"][number]): User =>
  userSchema.strip().parse(record);
export function visiblePairs(db: Db, user: User) {
  if (user.role === "ADMIN") return db.projectTeams;
  const ids = new Set(
    db.projectTeamMembers
      .filter((m) => m.userId === user.id)
      .map((m) => m.projectTeamId),
  );
  return db.projectTeams.filter((p) => ids.has(p.id));
}
export function visibleProjects(
  db: Db,
  user: User,
  includeArchived = false,
): Project[] {
  const allowed = visiblePairs(db, user);
  return db.projects.flatMap((p) => {
    if (p.archivedAt && !includeArchived) return [];
    const teams = allowed
      .filter((pt) => pt.projectId === p.id)
      .map((pt) => {
        const { name, type, avatarId } = db.teams.find(
          (t) => t.id === pt.teamId,
        )!;
        return { ...pt, name, type, avatarId };
      });
    const member = db.projectMembers.find(
      (m) => m.projectId === p.id && m.userId === user.id,
    );
    if (user.role !== "ADMIN" && (!teams.length || !member)) return [];
    return [
      {
        ...projectSchema.strip().parse(p),
        teams,
        permissions:
          user.role === "ADMIN" ? permission.options : member!.permissions,
      },
    ];
  });
}
export function createSession(
  db: Db,
  userId: string,
  tokenHash: string,
  expiresAt: string,
  previous: string,
) {
  const now = new Date().toISOString();
  db.sessions = db.sessions.filter(
    (s) => s.tokenHash !== previous && !s.revokedAt && s.expiresAt > now,
  );
  db.sessions.push({
    id: randomUUID(),
    userId,
    tokenHash,
    expiresAt,
    revokedAt: null,
  });
}
