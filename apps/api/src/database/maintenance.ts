import { copyFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { hash } from "argon2";
import { avatarIds } from "@colen/shared";
import { enrichWorkspace } from "./seed/workspace";
import { expandDirectory } from "./seed/directory";
import { refreshDemoPeople } from "./seed/refresh-people";
import { JsonStore, persist } from "./jsonStore";
import { validate, type Db } from "./schema";
import { seed } from "./seed";
import { migrateWorkflows } from "./migrate-workflows";

type Result = {
  revision?: number;
  backup?: string;
  [detail: string]: unknown;
};
type Command = (dir: string, flags: string[]) => Promise<Result>;

const databaseFile = (dir: string) => join(dir, "db.json");
const readJson = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(path, "utf8"));
const readDatabase = async (path: string) =>
  validate(migrateWorkflows(await readJson(path)).data);

async function backupFile(dir: string, label: number | "pre-restore") {
  const folder = join(dir, "backups");
  await mkdir(folder, { recursive: true });
  const backup = join(folder, label + "-" + randomUUID() + ".json");
  await copyFile(databaseFile(dir), backup);
  return backup;
}

function requireConfirmation(flags: string[]) {
  if (!flags.includes("--confirm"))
    throw Error("Stop the API first and pass --confirm");
}

async function replaceDatabase(dir: string, next: Db, backup?: string) {
  next.sessions = [];
  await persist(dir, next);
  return { backup, revision: next.revision, tasks: next.tasks.length };
}

/** Pairs every project and team with the avatar its position should have. */
function avatarPlan(db: Db) {
  const entities = [
    ...db.projects.map((entity) => ({ kind: "project" as const, entity })),
    ...db.teams.map((entity) => ({ kind: "team" as const, entity })),
  ];
  return entities
    .map((item, index) => ({
      ...item,
      avatarId: avatarIds[index % avatarIds.length],
    }))
    .filter(({ entity, avatarId }) => entity.avatarId !== avatarId);
}

function avatarSummary(db: Db, changed: number) {
  return {
    changed,
    revision: db.revision,
    projects: db.projects.length,
    teams: db.teams.length,
    uniqueAvatarIds: new Set(
      [...db.projects, ...db.teams].map((entity) => entity.avatarId),
    ).size,
  };
}

const assignAvatars: Command = async (dir) => {
  const store = await JsonStore.load(dir);
  const current = store.read((db) => avatarSummary(db, avatarPlan(db).length));
  if (!current.changed) return { ...current, backup: undefined };
  const backup = await store.backup();
  const result = await store.write((db) => {
    const actor = db.users.find(
      (user) => user.role === "ADMIN" && !user.disabledAt,
    );
    if (!actor) throw Error("An active administrator is required");
    const at = new Date().toISOString();
    const plan = avatarPlan(db);
    for (const { kind, entity, avatarId } of plan) {
      const before = { ...entity };
      entity.avatarId = avatarId;
      db.auditLogs.push({
        id: randomUUID(),
        actorId: actor.id,
        projectId: kind === "project" ? entity.id : null,
        projectTeamId: null,
        action: kind + ".updated",
        entityType: kind,
        entityId: entity.id,
        before,
        after: { ...entity },
        at,
        requestId: "maintenance:assign-avatars",
      });
    }
    return avatarSummary(db, plan.length);
  });
  return { ...result, backup };
};

const refreshPeople: Command = async (dir, flags) => {
  const store = await JsonStore.load(dir);
  // The refresh mutates its input, so the dry run works on a private copy.
  const preview = store.read((db) => ({
    revision: db.revision,
    ...refreshDemoPeople(structuredClone(db)),
  }));
  if (!flags.includes("--apply") || (!preview.names && !preview.titles))
    return { ...preview, backup: undefined };
  const backup = await store.backup();
  return store.write((db) => ({
    backup,
    revision: db.revision,
    ...refreshDemoPeople(db),
  }));
};

const enrichDemo: Command = async (dir) => {
  const store = await JsonStore.load(dir);
  const backup = await store.backup();
  return store.write((db) => ({
    backup,
    revision: db.revision,
    ...enrichWorkspace(db),
  }));
};

const expandDemoDirectory: Command = async (dir) => {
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
};

const check: Command = async (dir) => {
  const db = await readDatabase(databaseFile(dir));
  return {
    schemaVersion: db.schemaVersion,
    revision: db.revision,
    tasks: db.tasks.length,
    projects: db.projects.length,
  };
};

function countLegacyEvents(raw: unknown) {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("configurationEvents" in raw) ||
    !Array.isArray(raw.configurationEvents)
  )
    return 0;
  return raw.configurationEvents.filter(
    (event: unknown) =>
      typeof event === "object" && event !== null && "key" in event,
  ).length;
}

const migrate: Command = async (dir, flags) => {
  const raw = await readJson(databaseFile(dir));
  const migration = migrateWorkflows(raw);
  const db = validate(migration.data);
  const migratedEvents = countLegacyEvents(raw);
  const pending = migratedEvents > 0 || migration.changed > 0;
  let backup: string | undefined;
  if (pending && flags.includes("--confirm")) {
    backup = await backupFile(dir, db.revision);
    db.revision++;
    await persist(dir, db);
  }
  return {
    schemaVersion: db.schemaVersion,
    migratedEvents,
    migratedConfigurations: migration.changed,
    revision: db.revision,
    backup,
  };
};

const backup: Command = async (dir) => {
  const db = await readDatabase(databaseFile(dir));
  return { backup: await backupFile(dir, db.revision) };
};

const restore: Command = async (dir, flags) => {
  requireConfirmation(flags);
  const next = await readDatabase(flags[0]);
  let saved: string | undefined;
  try {
    // The current file may be damaged, so it is copied without being parsed.
    saved = await backupFile(dir, "pre-restore");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return replaceDatabase(dir, next, saved);
};

const reset: Command = async (dir, flags) => {
  requireConfirmation(flags);
  const current = await readDatabase(databaseFile(dir));
  const next = validate(await seed());
  return replaceDatabase(dir, next, await backupFile(dir, current.revision));
};

const commands = new Map<string, Command>([
  ["check", check],
  ["backup", backup],
  ["restore", restore],
  ["reset", reset],
  ["migrate", migrate],
  ["expand-directory", expandDemoDirectory],
  ["enrich-demo", enrichDemo],
  ["refresh-demo-people", refreshPeople],
  ["assign-avatars", assignAvatars],
]);

export async function maintain(dir: string, [name, ...flags]: string[]) {
  const command = commands.get(name);
  if (!command) throw Error("Expected one of: " + [...commands.keys()].join(", "));
  return command(dir, flags);
}
