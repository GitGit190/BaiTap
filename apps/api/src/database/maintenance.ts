import { copyFile, mkdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { hash } from "argon2";
import { enrichWorkspace } from "./seed/workspace";
import { expandDirectory } from "./seed/directory";
import { refreshDemoPeople } from "./seed/refresh-people";
import { JsonStore, persist } from "./jsonStore";
import { validate } from "./schema";
import { seed } from "./seed";
import { avatarIds } from "@colen/shared";
import { migrateWorkflows } from "./migrate-workflows";
const read = async (path: string) =>
  validate(migrateWorkflows(JSON.parse(await readFile(path, "utf8"))).data);
export async function maintain(dir: string, args: string[]) {
  const [command, ...flags] = args;
  if (command === "assign-avatars") {
    const store = await JsonStore.load(dir);
    const plan = store.read((db) => {
      const entities = [...db.projects, ...db.teams];
      return {
        changed: entities.reduce(
          (count, entity, index) =>
            count +
            Number(entity.avatarId !== avatarIds[index % avatarIds.length]),
          0,
        ),
        projects: db.projects.length,
        teams: db.teams.length,
        uniqueAvatarIds: new Set(entities.map((entity) => entity.avatarId))
          .size,
      };
    });
    if (!plan.changed)
      return {
        ...plan,
        revision: store.read((db) => db.revision),
        backup: undefined,
      };
    const backup = await store.backup();
    const result = await store.write((db) => {
      const actor = db.users.find(
        (user) => user.role === "ADMIN" && !user.disabledAt,
      );
      if (!actor) throw Error("An active administrator is required");
      let changed = 0;
      const at = new Date().toISOString();
      const requestId = "maintenance:assign-avatars";
      for (const [index, project] of db.projects.entries()) {
        const avatarId = avatarIds[index % avatarIds.length];
        if (project.avatarId === avatarId) continue;
        const before = structuredClone(project);
        project.avatarId = avatarId;
        db.auditLogs.push({
          id: randomUUID(),
          actorId: actor.id,
          projectId: project.id,
          projectTeamId: null,
          action: "project.updated",
          entityType: "project",
          entityId: project.id,
          before,
          after: structuredClone(project),
          at,
          requestId,
        });
        changed++;
      }
      for (const [index, team] of db.teams.entries()) {
        const avatarId =
          avatarIds[(db.projects.length + index) % avatarIds.length];
        if (team.avatarId === avatarId) continue;
        const before = structuredClone(team);
        team.avatarId = avatarId;
        db.auditLogs.push({
          id: randomUUID(),
          actorId: actor.id,
          projectId: null,
          projectTeamId: null,
          action: "team.updated",
          entityType: "team",
          entityId: team.id,
          before,
          after: structuredClone(team),
          at,
          requestId,
        });
        changed++;
      }
      const entities = [...db.projects, ...db.teams];
      return {
        changed,
        revision: db.revision,
        projects: db.projects.length,
        teams: db.teams.length,
        uniqueAvatarIds: new Set(entities.map((entity) => entity.avatarId))
          .size,
      };
    });
    return { ...result, backup };
  }
  if (command === "refresh-demo-people") {
    const store = await JsonStore.load(dir);
    const counts = store.read(refreshDemoPeople);
    if (!flags.includes("--apply") || (!counts.names && !counts.titles))
      return {
        ...counts,
        backup: undefined,
        revision: store.read((db) => db.revision),
      };
    const backup = await store.backup();
    return store.write((db) => ({
      backup,
      revision: db.revision,
      ...refreshDemoPeople(db),
    }));
  }
  if (command === "enrich-demo") {
    const store = await JsonStore.load(dir);
    const backup = await store.backup();
    return store.write((db) => ({
      backup,
      revision: db.revision,
      ...enrichWorkspace(db),
    }));
  }
  if (command === "expand-directory") {
    const store = await JsonStore.load(dir);
    const backup = await store.backup();
    const passwordHash = await hash("ColenDemo!24");
    return store.write((db) => {
      expandDirectory(db, passwordHash);
      return {
        backup,
        revision: db.revision,
        users: db.users.length,
        teams: db.teams.length,
      };
    });
  }
  const file = join(dir, "db.json"),
    folder = join(dir, "backups");
  if (!["check", "backup", "restore", "reset", "migrate"].includes(command))
    throw Error(
      "Expected check, backup, restore, reset, migrate, expand-directory, enrich-demo, refresh-demo-people or assign-avatars",
    );
  const restoring = command === "restore";
  if ((restoring || command === "reset") && !flags.includes("--confirm"))
    throw Error("Stop the API first and pass --confirm");
  if (command === "migrate") {
    const raw: unknown = JSON.parse(await readFile(file, "utf8"));
    const migration = migrateWorkflows(raw);
    const current = validate(migration.data);
    const events = typeof raw === "object" && raw !== null &&
      "configurationEvents" in raw && Array.isArray(raw.configurationEvents)
      ? raw.configurationEvents : [];
    const changed = events.filter((event: unknown) =>
      typeof event === "object" && event !== null && "key" in event,
    ).length;
    if ((!changed && !migration.changed) || !flags.includes("--confirm"))
      return { migratedEvents: changed, migratedConfigurations: migration.changed, conflictingTransitions: migration.conflicts, revision: current.revision, backup: undefined };
    await mkdir(folder, { recursive: true });
    const backup = join(folder, current.revision + "-" + randomUUID() + ".json");
    await copyFile(file, backup);
    current.revision++;
    await persist(dir, current);
    return { migratedEvents: changed, migratedConfigurations: migration.changed, conflictingTransitions: migration.conflicts, revision: current.revision, backup };
  }
  const current = restoring ? undefined : await read(file);
  if (current && command === "check") {
    // Schema v1 is the initial release. Reject unknown versions before writing.
    return {
      schemaVersion: current.schemaVersion,
      revision: current.revision,
      tasks: current.tasks.length,
      projects: current.projects.length,
    };
  }
  const next = restoring
    ? await read(flags[0])
    : command === "reset"
      ? validate(await seed())
      : undefined;
  await mkdir(folder, { recursive: true });
  let backup: string | undefined;
  try {
    await stat(file);
    backup = join(
      folder,
      (current?.revision ?? "pre-restore") + "-" + randomUUID() + ".json",
    );
    await copyFile(file, backup);
  } catch (error) {
    if (
      !restoring ||
      backup ||
      (error as NodeJS.ErrnoException).code !== "ENOENT"
    )
      throw error;
  }
  if (next) {
    next.sessions = [];
    await persist(dir, next);
    return { backup, revision: next.revision, tasks: next.tasks.length };
  }
  return { backup };
}
