import { z } from "zod";
import {
  permission,
  preset,
  type Permission,
  type projectMemberSchema,
} from "@colen/shared";
import { ensure } from "../../hooks/authorize";
export const permissionsBody = z.strictObject({
  preset,
  permissions: z.array(permission),
});
type Member = z.infer<typeof projectMemberSchema>;
export function checkPermissions(keys: Permission[]) {
  const set = new Set(keys);
  ensure(set.size === keys.length, 422, "INVALID_PERMISSIONS");
  if (
    keys.some(
      (k) =>
        ![
          "VIEW_SPRINT",
          "VIEW_REPORT",
          "VIEW_AUDIT",
          "MANAGE_PERMISSIONS",
        ].includes(k),
    )
  )
    ensure(set.has("VIEW_TASK"), 422, "INVALID_PERMISSIONS");
  if (set.has("MANAGE_SPRINT_TASKS") || set.has("VIEW_REPORT"))
    ensure(set.has("VIEW_SPRINT"), 422, "INVALID_PERMISSIONS");
}
export function checkDelegation(
  actor: Member,
  target: Member,
  input: z.infer<typeof permissionsBody>,
) {
  ensure(
    actor.projectId === target.projectId &&
      actor.userId !== target.userId &&
      actor.permissions.includes("MANAGE_PERMISSIONS"),
  );
  ensure(
    target.preset === "BASE_MEMBER" &&
      input.preset === "BASE_MEMBER" &&
      ![...target.permissions, ...input.permissions].includes(
        "MANAGE_PERMISSIONS",
      ),
  );
  for (const key of permission.options)
    if (input.permissions.includes(key) !== target.permissions.includes(key))
      ensure(actor.permissions.includes(key));
}
