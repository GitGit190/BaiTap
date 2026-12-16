import { randomBytes } from "node:crypto";
import { verify } from "argon2";
import { loginSchema } from "@colen/shared";
import type { FastifyInstance } from "fastify";
import {
  cookieName,
  digest,
  sessionHash,
  requireUser,
} from "../../hooks/authenticate";
import { createSession, publicUser, visibleProjects } from "./auth.repository";
import { AppError } from "../../errors/AppError";
import { env } from "../../config/env";
import type { JsonStore } from "../../database/jsonStore";

const ttl = 7 * 24 * 60 * 60;
const options = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.WEB_ORIGIN.startsWith("https:"),
};
export function authRoutes(app: FastifyInstance, store: JsonStore) {
  app.post(
    "/api/v1/auth/login",
    { config: { rateLimit: { max: 12, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const { email, password } = loginSchema.parse(req.body);
      const match = store.read((db) => db.users.find((u) => u.email === email));
      const valid = await verify(
        match?.passwordHash ?? store.read((db) => db.users[0].passwordHash),
        password,
      );
      if (!match || !valid || match.disabledAt)
        throw new AppError(401, "UNAUTHORIZED");
      const token = randomBytes(32).toString("base64url");
      const user = await store.write((db) => {
        const current = db.users.find(
          (u) =>
            u.id === match.id &&
            !u.disabledAt &&
            u.passwordHash === match.passwordHash,
        );
        if (!current) throw new AppError(401, "UNAUTHORIZED");
        createSession(
          db,
          current.id,
          digest(token),
          new Date(Date.now() + ttl * 1000).toISOString(),
          sessionHash(req),
        );
        return publicUser(current);
      });
      reply.setCookie(cookieName, token, { ...options, maxAge: ttl });
      return user;
    },
  );
  app.get("/api/v1/auth/me", async (req) =>
    store.read((db) => {
      const user = publicUser(requireUser(db, sessionHash(req)));
      return { user, projects: visibleProjects(db, user, true) };
    }),
  );
  app.post("/api/v1/auth/logout", async (req, reply) => {
    const hash = sessionHash(req);
    await store.write((db) => {
      requireUser(db, hash);
      db.sessions.find((s) => s.tokenHash === hash)!.revokedAt =
        new Date().toISOString();
    });
    return reply.clearCookie(cookieName, options).code(204).send();
  });
}
