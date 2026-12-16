import { createHash } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { Db } from "../database/schema";
import { AppError } from "../errors/AppError";

export const cookieName = "colen_session";
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const sessionHash = (req: FastifyRequest) =>
  digest(req.cookies[cookieName] ?? "");
export function requireUser(db: Db, tokenHash: string, now = Date.now()) {
  const session = db.sessions.find(
    (s) =>
      s.tokenHash === tokenHash &&
      !s.revokedAt &&
      Date.parse(s.expiresAt) > now,
  );
  const user =
    session && db.users.find((u) => u.id === session.userId && !u.disabledAt);
  if (!user) throw new AppError(401, "UNAUTHORIZED");
  return user;
}
