import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import type { ApiError } from "@colen/shared";
import { AppError } from "./AppError";

export function registerErrors(app: FastifyInstance) {
  app.setNotFoundHandler((req, reply) =>
    reply.status(404).send({ error: { code: "NOT_FOUND", requestId: req.id } }),
  );
  app.setErrorHandler((error, req, reply) => {
    const status =
      error instanceof ZodError
        ? 400
        : error instanceof AppError
          ? error.statusCode
          : error instanceof Error &&
              "statusCode" in error &&
              typeof error.statusCode === "number" &&
              error.statusCode >= 400 &&
              error.statusCode < 500
            ? error.statusCode
            : 500;
    const fields =
      error instanceof ZodError
        ? Object.fromEntries(
            error.issues.map((i) => [i.path.join("."), i.code]),
          )
        : error instanceof AppError
          ? error.fields
          : undefined;
    const code =
      error instanceof AppError
        ? error.code
        : status === 429
          ? "TOO_MANY_ATTEMPTS"
          : status >= 500
            ? "INTERNAL_ERROR"
            : "INVALID_REQUEST";
    if (status >= 500)
      req.log.error({ code, requestId: req.id }, "Request failed");
    const body: ApiError = { error: { code, fields, requestId: req.id } };
    return reply.status(status).send(body);
  });
}
