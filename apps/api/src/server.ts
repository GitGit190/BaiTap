import { buildApp } from "./app";
import { env } from "./config/env";
const app = await buildApp();
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => void app.close());
await app.listen({ host: env.HOST, port: env.API_PORT });
