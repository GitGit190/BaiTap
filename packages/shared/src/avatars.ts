import { z } from "zod";

export const avatarIds = Array.from(
  { length: 40 },
  (_, index) => `avatar-${String(index + 1).padStart(2, "0")}`,
) as [string, ...string[]];

export const avatarIdValueSchema = z.enum(avatarIds);
export const avatarIdSchema = avatarIdValueSchema.default("avatar-01");
export type AvatarId = z.infer<typeof avatarIdSchema>;
