import type { FastifyInstance, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { id, type Permission, type User } from "@colen/shared";
import type { Db } from "../database/schema";
import type { JsonStore } from "../database/jsonStore";
import { requireUser, sessionHash } from "./authenticate";
import { publicUser, visiblePairs } from "../modules/auth/auth.repository";
import { AppError } from "../errors/AppError";

export function ensure(
  condition: unknown,
  status = 403,
  code = "FORBIDDEN",
): asserts condition {
  if (!condition) throw new AppError(status, code);
}
export function find<T>(item: T | undefined): T {
  ensure(item, 404, "NOT_FOUND");
  return item;
}
export const pageFields = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};
export function paginate<T>(
  items: T[],
  { page, pageSize }: { page: number; pageSize: number },
) {
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    meta: {
      page,
      pageSize,
      total: items.length,
      totalPages: Math.ceil(items.length / pageSize),
    },
  };
}
export const person = (u: User) => ({ id: u.id, displayName: u.displayName });
export class Context {
  user: User;
  allowed: Db["projectTeams"];
  now = new Date().toISOString();
  params: Record<string, string>;
  constructor(
    public db: Db,
    public req: FastifyRequest,
  ) {
    this.user = publicUser(requireUser(db, sessionHash(req)));
    this.allowed = visiblePairs(db, this.user);
    this.params = z.record(z.string(), id).parse(req.params);
  }
  admin() {
    ensure(this.user.role === "ADMIN");
  }
  can(projectId: string, key: Permission) {
    return (
      this.user.role === "ADMIN" ||
      this.db.projectMembers.some(
        (m) =>
          m.projectId === projectId &&
          m.userId === this.user.id &&
          m.permissions.includes(key),
      )
    );
  }
  project(projectId = this.params.projectId, ...keys: Permission[]) {
    const p = find(this.db.projects.find((x) => x.id === projectId));
    ensure(
      this.user.role === "ADMIN" ||
        this.allowed.some((t) => t.projectId === projectId),
      404,
      "NOT_FOUND",
    );
    for (const key of keys) ensure(this.can(projectId, key));
    ensure(!p.archivedAt || this.req.method === "GET", 409, "PROJECT_ARCHIVED");
    return p;
  }
  pair(...keys: Permission[]) {
    const { projectId, teamId } = this.params;
    const pair = find(
      this.allowed.find(
        (p) => p.projectId === projectId && p.teamId === teamId,
      ),
    );
    this.project(projectId, ...keys);
    return pair;
  }
  version(row: { version: number }) {
    const tag = this.req.headers["if-match"];
    ensure(tag, 428, "IF_MATCH_REQUIRED");
    ensure(tag === '"' + row.version + '"', 412, "VERSION_CONFLICT");
  }
  audit(
    action: string,
    entityId: string,
    before: object | null,
    after: object | null,
    projectId: string | null = this.params.projectId ?? null,
    projectTeamId: string | null = null,
  ) {
    this.db.auditLogs.push({
      id: randomUUID(),
      actorId: this.user.id,
      at: this.now,
      requestId: this.req.id,
      projectId,
      projectTeamId,
      action,
      entityType: action.split(".")[0],
      entityId,
      before: before ? structuredClone({ ...before }) : null,
      after: after ? structuredClone({ ...after }) : null,
    });
  }
}
export function endpoints(app: FastifyInstance, store: JsonStore) {
  return (
    method: "GET" | "POST" | "PATCH" | "DELETE" | "PUT",
    path: string,
    handle: (ctx: Context) => unknown,
    status = 200,
  ) => {
    app.route({
      method,
      url: "/api/v1" + path,
      preHandler: async (req) => {
        if (req.body !== undefined)
          ensure(
            req.headers["content-type"]?.split(";")[0] === "application/json",
            400,
            "INVALID_REQUEST",
          );
      },
      handler: async (req, reply) => {
        const run = (db: Db) => handle(new Context(db, req));
        const data =
          method === "GET" ? store.read(run) : await store.write(run);
        return reply.code(status).send(data);
      },
    });
  };
}
export type Endpoint = ReturnType<typeof endpoints>;
export const P = "/projects/:projectId",
  C = P + "/teams/:teamId",
  T = "/tasks/:taskId",
  S = C + "/sprints/:sprintId";
