import { z } from "zod";
export const env = z
  .object({
    HOST: z.string().default("127.0.0.1"),
    API_PORT: z.coerce.number().int().positive().max(65535).default(4000),
    WEB_ORIGIN: z
      .url()
      .transform((value) => new URL(value).origin)
      .default("http://localhost:3000"),
    DATA_DIR: z.string().min(1).default("data"),
    LOG_LEVEL: z
      .enum(["silent", "error", "warn", "info", "debug"])
      .default("info"),
  })
  .parse(process.env);
