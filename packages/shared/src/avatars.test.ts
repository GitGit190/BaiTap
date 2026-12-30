import { expect, it } from "vitest";
import { avatarIdSchema, avatarIds } from "./avatars";

it("accepts exactly the 40 built-in avatar ids and defaults to the first", () => {
  expect(avatarIds).toHaveLength(40);
  for (const avatarId of avatarIds) {
    expect(avatarIdSchema.parse(avatarId)).toBe(avatarId);
  }
  expect(avatarIdSchema.parse(undefined)).toBe("avatar-01");
  expect(avatarIdSchema.safeParse("upload.svg").success).toBe(false);
});
