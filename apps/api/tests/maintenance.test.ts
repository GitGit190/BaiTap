import { expect, it } from "vitest";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fixture } from "./fixture";
import { persist, JsonStore } from "../src/database/jsonStore";
import { enrichWorkspace } from "../src/database/seed/workspace";
import { maintain } from "../src/database/maintenance";

it("assigns distinct system avatars across project and team records with an atomic audit trail", async () => {
  const { dir } = await (await fixture())("admin");
  const store = await JsonStore.load(dir);
  await store.write((db) => {
    for (const project of db.projects) project.avatarId = "avatar-01";
    for (const team of db.teams) team.avatarId = "avatar-01";
  });
  const before = store.read((db) => db.auditLogs.length);
  const result = await maintain(dir, ["assign-avatars"]);
  if (!("changed" in result)) throw Error("Avatar assignment did not run");
  expect(result.changed).toBeGreaterThan(0);
  expect(result.uniqueAvatarIds).toBe(40);
  expect(result.backup).toBeTruthy();
  const updated = (await JsonStore.load(dir)).read((db) => db);
  const entityAvatars = [
    ...updated.projects.map((project) => project.avatarId),
    ...updated.teams.map((team) => team.avatarId),
  ];
  expect(new Set(entityAvatars.slice(0, 40)).size).toBe(40);
  expect(updated.auditLogs.length - before).toBe(result.changed);
  const revision = updated.revision;
  expect(await maintain(dir, ["assign-avatars"])).toMatchObject({
    changed: 0,
    revision,
    backup: undefined,
  });
}, 30000);

it("refreshes legacy demo identities without changing their links or custom titles", async () => {
  const { dir } = await (await fixture())("admin");
  const store = await JsonStore.load(dir);
  const userId = await store.write((db) => {
    const person = db.users.find(
      (user) => user.email === "member.001@colen.test",
    )!;
    const [legacy, custom] = db.teamMembers.filter(
      (row) => row.userId === person.id,
    );
    person.displayName = "Demo Member 001";
    legacy.jobTitle = "Contributor";
    custom.jobTitle = "Customer Success Lead";
    return person.id;
  });
  const before = store.read((db) => db);
  expect(await maintain(dir, ["refresh-demo-people"])).toMatchObject({
    names: 1,
    titles: 1,
  });
  const applied = await maintain(dir, ["refresh-demo-people", "--apply"]);
  expect(applied).toMatchObject({ names: 1, titles: 1 });
  const after = (await JsonStore.load(dir)).read((db) => db);
  const [legacy, custom] = after.teamMembers.filter(
    (row) => row.userId === userId,
  );
  expect(legacy.jobTitle).not.toBe("Contributor");
  expect(custom.jobTitle).toBe("Customer Success Lead");
  expect(after.users.find((row) => row.id === userId)?.displayName).not.toBe(
    "Demo Member 001",
  );
  expect({
    ...after,
    revision: before.revision,
    users: before.users,
    teamMembers: before.teamMembers,
  }).toEqual(before);
  expect(await maintain(dir, ["refresh-demo-people", "--apply"])).toMatchObject(
    {
      names: 0,
      titles: 0,
    },
  );
});
it("T04 validates backups before restore, preserves damaged data and confirms resets", async () => {
  const { dir } = await (await fixture())("admin");
  const file = join(dir, "db.json");
  const saved = await maintain(dir, ["backup"]);
  const original = await readFile(file, "utf8");
  await expect(maintain(dir, ["reset"])).rejects.toThrow("confirm");
  await expect(maintain(dir, ["restore", saved.backup!])).rejects.toThrow(
    "confirm",
  );
  expect(await readFile(file, "utf8")).toBe(original);
  await writeFile(file, "broken");
  await expect(maintain(dir, ["migrate"])).rejects.toThrow();
  await expect(maintain(dir, ["restore", file, "--confirm"])).rejects.toThrow();
  const restored = await maintain(dir, ["restore", saved.backup!, "--confirm"]);
  expect(await readFile(restored.backup!, "utf8")).toBe("broken");
  expect((await JsonStore.load(dir)).read((db) => db.sessions)).toEqual([]);
  expect(await maintain(dir, ["migrate"])).toMatchObject({
    schemaVersion: 1,
    revision: restored.revision,
  });
  expect(await maintain(dir, ["reset", "--confirm"])).toMatchObject({
    revision: 0,
  });
}, 30000);
it("T17 failed completion never publishes a snapshot, audit or reassignment", async () => {
  let fail = false;
  const { dir, pair, call } = await (
    await fixture(async (path, db) => {
      if (fail) throw Error("Simulated persistence failure");
      await persist(path, db);
    })
  )("admin");
  const file = join(dir, "db.json");
  const [active] = (await call("GET", pair + "/sprints")).json();
  const original = await readFile(file, "utf8");
  const backlog = async () => (await call("GET", pair + "/backlog")).json();
  const before = await backlog();
  const close = () =>
    call(
      "POST",
      pair + "/sprints/" + active.id + "/complete",
      undefined,
      active.version,
    );
  fail = true;
  expect((await close()).statusCode).toBe(500);
  expect(await readFile(file, "utf8")).toBe(original);
  expect(await backlog()).toEqual(before);
  expect((await call("GET", pair + "/sprints")).json()[0].state).toBe("ACTIVE");
  fail = false;
  expect((await close()).statusCode).toBe(200);
  expect((await close()).statusCode).toBe(412);
  const db = await JsonStore.load(dir);
  expect(db.read((d) => d.sprintSnapshots)).toHaveLength(1);
  expect(
    db.read((d) =>
      d.auditLogs.filter((log) => log.action === "sprint.completed"),
    ),
  ).toHaveLength(1);
}, 30000);

it("seeds five projects, at least five tasks per project team and two teams per member", async () => {
  const { dir } = await (await fixture())("admin");
  const store = await JsonStore.load(dir);
  store.read((db) => {
    expect(db.users).toHaveLength(500);
    expect(new Set(db.users.map((user) => user.displayName)).size).toBe(500);
    const generated = db.users.filter((user) =>
      user.email.startsWith("member."),
    );
    expect(generated.length).toBeGreaterThan(450);
    expect(
      generated.every((user) => /^\p{L}+(?: \p{L}+)+$/u.test(user.displayName)),
    ).toBe(true);
    const jobTitles = new Set(db.teamMembers.map((member) => member.jobTitle));
    for (const title of [
      "Frontend Developer",
      "QA Engineer",
      "Product Designer",
      "Product Manager",
      "Support Specialist",
    ]) {
      expect(jobTitles.has(title)).toBe(true);
    }
    for (const placeholder of [
      "Contributor",
      "Developer",
      "Reviewer",
      "Team Lead",
      "MEMBER",
      "ADMIN",
      "MANAGER",
      "BASE_MEMBER",
    ]) {
      expect(jobTitles.has(placeholder)).toBe(false);
    }
    expect(db.projects.map((project) => project.key)).toEqual([
      "COL",
      "PAY",
      "ATLAS",
      "PULSE",
      "ORBIT",
    ]);
    for (const pair of db.projectTeams) {
      expect(
        db.tasks.filter(
          (task) => task.projectTeamId === pair.id && !task.deletedAt,
        ).length,
      ).toBeGreaterThanOrEqual(5);
    }
    for (const user of db.users.filter((user) => user.role === "MEMBER")) {
      expect(
        db.teamMembers.filter((member) => member.userId === user.id),
      ).toHaveLength(2);
    }
    const minh = db.users.find((user) => user.email === "minh@colen.test")!;
    const exampleTasks = db.tasks.filter((task) => task.reporterId === minh.id);
    expect(exampleTasks).toHaveLength(15);
    expect(
      exampleTasks.filter((task) => task.assigneeId === minh.id),
    ).toHaveLength(12);
    const reopened = exampleTasks.find(
      (task) => task.title === "Preserve the profile draft on a failed save",
    )!;
    expect(
      db.taskEvents
        .filter((event) => event.taskId === reopened.id)
        .map((event) => event.after.status),
    ).toEqual(["TODO", "IN_PROGRESS", "DONE", "IN_PROGRESS"]);
    expect(
      db.comments.filter((comment) =>
        exampleTasks.some((task) => task.id === comment.taskId),
      ),
    ).toHaveLength(15);
    const before = structuredClone(db);
    enrichWorkspace(db);
    expect(db).toEqual(before);
  });
});
