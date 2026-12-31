import { z } from "zod";
export * from "./domain";
export * from "./user-detail";
export * from "./avatars";
export * from "./task-configuration";
export const healthSchema = z.object({ status: z.literal("ok") });
export type Health = z.infer<typeof healthSchema>;
export type ApiError = {
  error: { code: string; requestId: string; fields?: Record<string, string> };
};
export * from "./membership";
