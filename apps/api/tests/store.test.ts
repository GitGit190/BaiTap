import { expect, it } from "vitest";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { JsonStore } from "../src/database/jsonStore";
import { maintain } from "../src/database/maintenance";

it("migrates legacy configuration changes without losing history or sessions", async () => {
  const dir = await mkdtemp(join(tmpdir(), "colen-change-store-"));
  try {
    await JsonStore.load(dir);
    const path = join(dir, "db.json");
    const db = JSON.parse(await readFile(path, "utf8"));
    const taskId = db.tasks[0].id;
    const actorId = db.users[0].id;
    db.configurationEvents = [{
      taskId, actorId, at: "2026-12-31T19:45:01.693Z", revision: db.revision,
      kind: "configuration", key: "type", before: "task", after: "bug",
    }];
    await writeFile(path, JSON.stringify(db));
    expect(await maintain(dir, ["migrate"])).toMatchObject({ migratedEvents: 1 });
    const result = await maintain(dir, ["migrate", "--confirm"]);
    expect(result).toMatchObject({ migratedEvents: 1, backup: expect.any(String) });
    const migrated = JSON.parse(await readFile(path, "utf8"));
    expect(migrated.configurationEvents[0]).toMatchObject({
      taskId, actorId, change: { attribute: "type", before: "task", after: "bug" },
    });
    expect(migrated.configurationEvents[0]).not.toHaveProperty("key");
    expect(migrated.sessions).toEqual(db.sessions);
    expect(await maintain(dir, ["migrate", "--confirm"])).toMatchObject({ migratedEvents: 0 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
it("T04 serializes writes, preserves the last good snapshot and refuses corrupted data", async () => {
  const dir = await mkdtemp(join(tmpdir(), "colen-store-"));
  try {
    const store = await JsonStore.load(dir);
    await Promise.all(
      [1, 2].map(() => store.write((db) => db.projects[0].nextTaskNumber++)),
    );
    expect(store.read((db) => db.revision)).toBe(2);
    await expect(
      store.write((db) => (db.tasks[0].projectTeamId = db.projectTeams[1].id)),
    ).rejects.toThrow();
    await store.write((db) => (db.projects[0].name = "Saved"));
    const fail = await JsonStore.load(dir, async () => {
      throw Error("Disk error");
    });
    await expect(fail.write((db) => (db.tasks.length = 0))).rejects.toThrow();
    await expect(
      fail.write((db) => (db.projects[0].name = "Lost")),
    ).rejects.toThrow("Disk error");
    expect(fail.read((db) => db.projects[0].name)).toBe("Saved");
    const restored = await JsonStore.load(dir);
    expect(restored.read((db) => db.revision)).toBe(3);
    const path = join(dir, "db.json");
    await writeFile(path, "{bad");
    await expect(JsonStore.load(dir)).rejects.toThrow();
    expect(await readFile(path, "utf8")).toBe("{bad");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("assigns the default system avatar when loading older project and team records", async () => {
  const dir = await mkdtemp(join(tmpdir(), "colen-avatar-store-"));
  try {
    await JsonStore.load(dir);
    const path = join(dir, "db.json");
    const db = JSON.parse(await readFile(path, "utf8"));
    db.projects.forEach(
      (project: { avatarId?: string }) => delete project.avatarId,
    );
    db.teams.forEach((team: { avatarId?: string }) => delete team.avatarId);
    await writeFile(path, JSON.stringify(db));
    const store = await JsonStore.load(dir);
    expect(
      store.read((value) =>
        value.projects.every((p) => p.avatarId === "avatar-01"),
      ),
    ).toBe(true);
    expect(
      store.read((value) =>
        value.teams.every((team) => team.avatarId === "avatar-01"),
      ),
    ).toBe(true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("serves reads from an immutable snapshot that writes never touch", async () => {
  const dir = await mkdtemp(join(tmpdir(), "colen-snapshot-store-"));
  try {
    const store = await JsonStore.load(dir);
    const before = store.read((db) => db);
    expect(store.read((db) => db)).toBe(before);
    expect(() => store.read((db) => (db.projects[0].name = "Leak"))).toThrow(
      TypeError,
    );
    const name = before.projects[0].name;
    await store.write((db) => (db.projects[0].name = "Renamed"));
    expect(before.projects[0].name).toBe(name);
    const after = store.read((db) => db);
    expect(after.projects[0].name).toBe("Renamed");
    expect(() => after.tasks.pop()).toThrow(TypeError);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
