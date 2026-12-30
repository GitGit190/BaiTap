import { randomUUID } from "node:crypto";
import type { Db } from "../schema";
import { demoDisplayNames, demoJobTitle } from "./people";

export function expandDirectory(db: Db, passwordHash: string) {
  const emails = new Set(db.users.map((user) => user.email));
  const namesInUse = new Set(db.users.map((user) => user.displayName));
  const availableNames = [...demoDisplayNames()].filter(
    (name) => !namesInUse.has(name),
  );
  for (let number = 1; db.users.length < 500; number++) {
    const suffix = String(number).padStart(3, "0");
    const email = "member." + suffix + "@colen.test";
    if (emails.has(email)) continue;
    db.users.push({
      id: randomUUID(),
      email,
      displayName: availableNames.pop()!,
      role: "MEMBER",
      disabledAt: null,
      passwordHash,
    });
  }
  const names = new Set(db.teams.map((team) => team.name));
  const members = db.users.filter(
    (user) => user.role === "MEMBER" && !user.disabledAt,
  );
  for (let number = 1; db.teams.length < 100; number++) {
    const name =
      ["Product", "Platform", "Design", "Delivery"][(number - 1) % 4] +
      " Team " +
      String(number).padStart(3, "0");
    if (names.has(name)) continue;
    const id = randomUUID();
    db.teams.push({
      id,
      name,
      type: number % 2 ? "FUNCTIONAL" : "CROSS_FUNCTIONAL",
      avatarId: `avatar-${String(((number - 1) % 40) + 1).padStart(2, "0")}`,
    });
    for (let offset = 0; offset < Math.min(3, members.length); offset++) {
      db.teamMembers.push({
        teamId: id,
        userId: members[(number * 3 + offset) % members.length].id,
        jobTitle: demoJobTitle(name, offset),
      });
    }
  }
}
