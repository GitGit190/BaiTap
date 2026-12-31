import { sprintRoutes } from "./modules/sprints/sprints.routes";
import { taskRoutes } from "./modules/tasks/tasks.routes";
import { configurationRoutes } from "./modules/configuration/configuration.routes";
import { userDetailRoutes } from "./modules/users/user-detail.routes";
import { membershipRoutes } from "./modules/users/membership.routes";
import { endpoints } from "./hooks/authorize";
import { projectRoutes } from "./modules/projects/projects.routes";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { healthSchema } from "@colen/shared";
import { env } from "./config/env";
import { registerErrors } from "./errors/errorHandler";
import { AppError } from "./errors/AppError";
import { registerRequestLogger } from "./hooks/requestLogger";
import { JsonStore } from "./database/jsonStore";
import { authRoutes } from "./modules/auth/auth.routes";
import { requireUser, sessionHash } from "./hooks/authenticate";

export async function buildApp(
  dir = env.DATA_DIR,
  save?: Parameters<typeof JsonStore.load>[1],
) {
  const store = await JsonStore.load(dir, save);
  const app = Fastify({
    logger: { level: env.LOG_LEVEL },
    logController: new Fastify.LogController({ disableRequestLogging: true }),
  });
  registerErrors(app);
  registerRequestLogger(app);
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  app.addHook("onRequest", async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
    if (
      !["GET", "HEAD"].includes(req.method) &&
      req.headers.origin !== env.WEB_ORIGIN
    )
      throw new AppError(403, "INVALID_ORIGIN");
    if (
      req.routeOptions.url &&
      !["/api/v1/health", "/api/v1/auth/login"].includes(req.routeOptions.url)
    )
      store.read((db) => requireUser(db, sessionHash(req)));
  });
  app.get("/api/v1/health", async () => healthSchema.parse({ status: "ok" }));
  authRoutes(app, store);
  projectRoutes(endpoints(app, store));
  userDetailRoutes(endpoints(app, store));
  membershipRoutes(endpoints(app, store));
  taskRoutes(endpoints(app, store));
  configurationRoutes(endpoints(app, store));
  sprintRoutes(endpoints(app, store));
  return app;
}
