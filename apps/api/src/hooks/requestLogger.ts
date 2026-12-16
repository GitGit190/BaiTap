import type { FastifyInstance } from "fastify";
import { pinoHttp } from "pino-http";
export function registerRequestLogger(app: FastifyInstance) {
  const http = pinoHttp({
    logger: app.log as import("pino").Logger,
    wrapSerializers: false,
    customProps: (request) => ({
      requestId: request.id,
      route: "routePattern" in request ? request.routePattern : "unknown",
    }),
    serializers: {
      req: (request) => ({ method: request.method }),
      res: (response) => ({ statusCode: response.statusCode }),
      err: () => undefined,
    },
  });
  app.addHook("onRequest", (request, reply, done) => {
    Object.assign(request.raw, {
      id: request.id,
      routePattern: request.routeOptions.url ?? "unknown",
    });
    http(request.raw, reply.raw);
    done();
  });
}
