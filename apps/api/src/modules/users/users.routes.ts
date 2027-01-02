import { hash } from "argon2";
import { randomUUID as uuid } from "node:crypto";
import { z } from "zod";
import { loginSchema, role, text, userSchema } from "@colen/shared";
import { publicUser } from "../auth/auth.repository";
import { ensure, find, pageFields, paginate, type Endpoint } from "../../hooks/authorize";

export function userRoutes(route: Endpoint) {
  route("GET", "/directory/users", (ctx) => {
    ctx.admin();
    const filters = z
      .object({
        ...pageFields,
        q: z.string().trim().max(254).optional(),
        role: role.optional(),
      })
      .parse(ctx.req.query);
    const search = filters.q?.toLowerCase();
    const matches = ctx.db.users.filter(
      (user) =>
        (!filters.role || user.role === filters.role) &&
        (!search ||
          user.displayName.toLowerCase().includes(search) ||
          user.email.toLowerCase().includes(search)),
    );
    const page = paginate(matches, filters);
    return { ...page, items: page.items.map(publicUser) };
  });
  route("GET", "/users", (ctx) => {
    ctx.admin();
    return ctx.db.users.map(publicUser);
  });
  route(
    "POST",
    "/users",
    async (ctx) => {
      ctx.admin();
      const {
        email,
        password,
        displayName,
        role: systemRole,
      } = loginSchema.extend({ displayName: text, role }).parse(ctx.req.body);
      ensure(!ctx.db.users.some((u) => u.email === email), 409, "EMAIL_IN_USE");
      const user = {
        id: uuid(),
        email,
        displayName,
        role: systemRole,
        disabledAt: null,
        passwordHash: await hash(password),
      };
      ctx.db.users.push(user);
      ctx.audit("user.created", user.id, null, publicUser(user));
      return publicUser(user);
    },
    201,
  );
  route("PATCH", "/users/:userId", (ctx) => {
    ctx.admin();
    const input = userSchema
      .pick({ displayName: true, role: true })
      .extend({ email: loginSchema.shape.email, disabled: z.boolean() })
      .partial()
      .refine((v) => Object.keys(v).length > 0)
      .parse(ctx.req.body);
    const user = find(ctx.db.users.find((u) => u.id === ctx.params.userId));
    const before = publicUser(user);
    if (input.email !== undefined) {
      ensure(
        !ctx.db.users.some(
          (other) =>
            other.id !== user.id && other.email.toLowerCase() === input.email,
        ),
        409,
        "EMAIL_IN_USE",
      );
      user.email = input.email;
    }
    if (input.role !== undefined) {
      const isLastActiveAdmin =
        user.role === "ADMIN" &&
        !user.disabledAt &&
        !ctx.db.users.some(
          (other) =>
            other.id !== user.id && other.role === "ADMIN" && !other.disabledAt,
        );
      ensure(input.role !== "MEMBER" || !isLastActiveAdmin, 409, "LAST_ADMIN");
      user.role = input.role;
    }
    if (input.disabled !== undefined && input.disabled !== !!user.disabledAt) {
      ensure(!input.disabled || user.id !== ctx.user.id, 409, "SELF_DISABLE");
      user.disabledAt = input.disabled ? ctx.now : null;
      if (input.disabled)
        for (const s of ctx.db.sessions)
          if (s.userId === user.id) s.revokedAt = ctx.now;
    }
    if (input.displayName) user.displayName = input.displayName;
    ctx.audit("user.updated", user.id, before, publicUser(user));
    return publicUser(user);
  });
}
