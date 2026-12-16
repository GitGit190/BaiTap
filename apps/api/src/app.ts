import Fastify from "fastify";
import { healthSchema } from "@colen/shared";
import { env } from "./config/env";
import { registerErrors } from "./errors/errorHandler";
import { registerRequestLogger } from "./hooks/requestLogger";

export function buildApp() {
  const app = Fastify({
    logger: { level: env.LOG_LEVEL },
    logController: new Fastify.LogController({ disableRequestLogging: true }),
  });
  registerErrors(app);
  registerRequestLogger(app);
  app.get("/api/v1/health", async () => healthSchema.parse({ status: "ok" }));
  return app;
}
