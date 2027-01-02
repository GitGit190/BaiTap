import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { ATTACHMENT_MAX_BYTES, attachmentSchema } from "@colen/shared";
import type { JsonStore } from "../../database/jsonStore";
import { C, Context, ensure, find } from "../../hooks/authorize";
import { dropExpiredUploads, publicAttachment } from "./attachments.repository";

function fileName(header: unknown) {
  ensure(typeof header === "string", 400, "INVALID_REQUEST");
  try {
    return attachmentSchema.shape.name.parse(decodeURIComponent(header));
  } catch {
    ensure(false, 400, "INVALID_REQUEST");
  }
}

/** Registered as its own plugin so only these routes accept binary bodies. */
export async function attachmentRoutes(
  app: FastifyInstance,
  { store }: { store: JsonStore },
) {
  app.addContentTypeParser(
    "application/octet-stream",
    { parseAs: "buffer", bodyLimit: ATTACHMENT_MAX_BYTES },
    (_req, body, done) => done(null, body),
  );

  app.post(
    "/api/v1" + C + "/attachments",
    { bodyLimit: ATTACHMENT_MAX_BYTES },
    async (req, reply) => {
      const authorize = (ctx: Context) => {
        const pair = ctx.pair("VIEW_TASK");
        ensure(
          ctx.can(pair.projectId, "CREATE_TASK") ||
            ctx.can(pair.projectId, "EDIT_TASK"),
        );
        return pair;
      };
      // Check access before writing anything to disk.
      store.read((db) => authorize(new Context(db, req)));
      const content = req.body;
      ensure(Buffer.isBuffer(content), 400, "INVALID_REQUEST");
      const name = fileName(req.headers["x-file-name"]);
      const id = randomUUID();
      await store.saveFile(id, content);
      try {
        const { file, expired } = await store.write((db) => {
          const ctx = new Context(db, req);
          const pair = authorize(ctx);
          const expired = dropExpiredUploads(db, ctx.now);
          const file = {
            id,
            projectId: pair.projectId,
            taskId: null,
            uploaderId: ctx.user.id,
            name,
            size: content.length,
            createdAt: ctx.now,
          };
          (db.attachments ??= []).push(file);
          return { file, expired };
        });
        await Promise.allSettled(expired.map((item) => store.removeFile(item)));
        return reply.code(201).send(publicAttachment(file));
      } catch (error) {
        await store.removeFile(id);
        throw error;
      }
    },
  );

  app.get("/api/v1/attachments/:attachmentId", async (req, reply) => {
    const file = store.read((db) => {
      const ctx = new Context(db, req);
      const file = find(
        db.attachments?.find((item) => item.id === ctx.params.attachmentId),
      );
      if (!file.taskId) {
        ensure(file.uploaderId === ctx.user.id, 404, "NOT_FOUND");
        return file;
      }
      const task = find(
        db.tasks.find((item) => item.id === file.taskId && !item.deletedAt),
      );
      const pair = find(
        ctx.allowed.find((item) => item.id === task.projectTeamId),
      );
      ctx.project(pair.projectId, "VIEW_TASK");
      return file;
    });
    return reply
      .header("X-Content-Type-Options", "nosniff")
      .header(
        "Content-Disposition",
        "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
      )
      .type("application/octet-stream")
      .send(await store.readFile(file.id));
  });
}
