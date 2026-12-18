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
const read = async (path: string) =>
  validate(JSON.parse(await readFile(path, "utf8")));
export async function maintain(dir: string, args: string[]) {
  const [command, ...flags] = args;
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
      "Expected check, backup, restore, reset, migrate, expand-directory, enrich-demo or refresh-demo-people",
    );
  const restoring = command === "restore";
  if ((restoring || command === "reset") && !flags.includes("--confirm"))
    throw Error("Stop the API first and pass --confirm");
  const current = restoring ? undefined : await read(file);
  if (current && (command === "check" || command === "migrate")) {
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
