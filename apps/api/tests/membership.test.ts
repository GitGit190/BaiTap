import { expect, it } from "vitest";
import type { MembershipImpact } from "@colen/shared";
import { fixture } from "./fixture";
import { persist } from "../src/database/jsonStore";

it("transfers a task in another team and leaves unconnected tasks unassigned", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const team = admin.profile.projects[0].teams[1];
  const pair = admin.project + "/teams/" + team.teamId;
  const members = (await admin.call("GET", pair + "/members")).json<
    { id: string }[]
  >();
  const [departing] = members;
  const projectMembers = (await admin.call("GET", admin.project + "/members")).json<{ user: { id: string } }[]>();
  const replacement = projectMembers.find((member) => member.user.id !== departing.id)!.user;
  expect((await admin.call("PUT", "/teams/" + team.teamId + "/members/" + replacement.id, { jobTitle: null })).statusCode).toBe(200);
  expect((await admin.call("PUT", pair + "/members/" + replacement.id)).statusCode).toBe(200);
  const create = async (title: string) => {
    const response = await admin.call("POST", pair + "/tasks", {
      title,
      assigneeId: departing.id,
    });
    expect(response.statusCode).toBe(201);
    return response.json<{ id: string }>();
  };
  const connected = await create("Connected task");
  const unconnected = await create("Unconnected task");
  const path =
    "/users/" + departing.id + "/project-memberships/" + team.projectId;
  const impact = (
    await admin.call("GET", path + "/impact")
  ).json<MembershipImpact>();
  expect(
    impact.members.some(
      (m) => m.projectTeamId === team.id && m.id === replacement.id,
    ),
  ).toBe(true);
  expect(
    (
      await admin.call("POST", path + "/remove", {
        keepCompleted: true,
        reassignOpen: true,
        assignments: [{ taskId: connected.id, userId: replacement.id }],
      })
    ).statusCode,
  ).toBe(204);
  expect(
    (await admin.call("GET", "/tasks/" + connected.id)).json().assigneeId,
  ).toBe(replacement.id);
  expect(
    (await admin.call("GET", "/tasks/" + unconnected.id)).json().assigneeId,
  ).toBeNull();
}, 30000);

it("keeps completed assignments and transfers unfinished tasks when removing a project member", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const member = await login("minh");
  const userId = member.profile.user.id;
  const pair = member.profile.projects[0].teams[0];
  const path = "/users/" + userId + "/project-memberships/" + pair.projectId;
  const members = (
    await admin.call(
      "GET",
      admin.project + "/teams/" + pair.teamId + "/members",
    )
  ).json<{ id: string }[]>();
  const replacement = members.find((user) => user.id !== userId)!;
  expect(replacement).toBeDefined();
  const taskPath = admin.project + "/teams/" + pair.teamId + "/tasks";
  const create = async (title: string) => {
    const response = await admin.call("POST", taskPath, {
      title,
      assigneeId: userId,
    });
    expect(response.statusCode).toBe(201);
    return response.json<{ id: string; version: number }>();
  };
  const completed = await create("Completed membership task");
  const open = await create("Open membership task");
  expect(
    (
      await admin.call(
        "PATCH",
        "/tasks/" + completed.id + "/status",
        { status: "DONE" },
        completed.version,
      )
    ).statusCode,
  ).toBe(200);
  const impact = (
    await admin.call("GET", path + "/impact")
  ).json<MembershipImpact>();
  expect(
    impact.tasks.some((task) => task.id === completed.id && task.completed),
  ).toBe(true);
  const assignments = impact.tasks
    .filter((task) => !task.completed)
    .map((task) => ({
      taskId: task.id,
      userId: impact.members.find(
        (user) => user.projectTeamId === task.projectTeamId,
      )?.id,
    }));
  expect(assignments.every((item) => !!item.userId)).toBe(true);
  const result = await admin.call("POST", path + "/remove", {
    keepCompleted: true,
    reassignOpen: true,
    assignments,
  });
  expect(result.statusCode).toBe(204);
  expect(
    (await admin.call("GET", "/tasks/" + completed.id)).json().assigneeId,
  ).toBe(userId);
  expect((await admin.call("GET", "/tasks/" + open.id)).json().assigneeId).toBe(
    assignments.find((item) => item.taskId === open.id)?.userId,
  );
  const saved = (await admin.call("GET", "/tasks/" + completed.id)).json();
  expect(
    (
      await admin.call(
        "PATCH",
        "/tasks/" + completed.id + "/status",
        { status: "IN_PROGRESS" },
        saved.version,
      )
    ).statusCode,
  ).toBe(422);
}, 30000);

it("rolls back task reassignment and membership removal when persistence fails", async () => {
  let fail = false;
  const login = await fixture(async (dir, db) => {
    if (fail) throw new Error("Persistence failed");
    await persist(dir, db);
  });
  const admin = await login("admin");
  const member = await login("minh");
  const userId = member.profile.user.id;
  const pair = member.profile.projects[0].teams[0];
  const created = await admin.call(
    "POST",
    admin.project + "/teams/" + pair.teamId + "/tasks",
    {
      title: "Transactional assignment",
      assigneeId: userId,
    },
  );
  expect(created.statusCode).toBe(201);
  const task = created.json<{ id: string }>();
  const path = "/users/" + userId + "/team-memberships/" + pair.teamId;
  const input = { keepCompleted: true, reassignOpen: false, assignments: [] };
  fail = true;
  expect((await admin.call("POST", path + "/remove", input)).statusCode).toBe(
    500,
  );
  expect((await admin.call("GET", "/tasks/" + task.id)).json().assigneeId).toBe(
    userId,
  );
  expect(
    (await admin.call("GET", path + "/impact"))
      .json<MembershipImpact>()
      .tasks.some((t) => t.id === task.id),
  ).toBe(true);
  fail = false;
  expect((await admin.call("POST", path + "/remove", input)).statusCode).toBe(
    204,
  );
  expect(
    (await admin.call("GET", "/tasks/" + task.id)).json().assigneeId,
  ).toBeNull();
}, 30000);

it("removes a team membership and unassigns unfinished tasks when requested", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const member = await login("minh");
  const userId = member.profile.user.id;
  const pair = member.profile.projects[0].teams[0];
  const path = "/users/" + userId + "/team-memberships/" + pair.teamId;
  const created = await admin.call(
    "POST",
    admin.project + "/teams/" + pair.teamId + "/tasks",
    {
      title: "Team membership task",
      assigneeId: userId,
    },
  );
  expect(created.statusCode).toBe(201);
  const task = created.json<{ id: string }>();
  const result = await admin.call("POST", path + "/remove", {
    keepCompleted: true,
    reassignOpen: false,
    assignments: [],
  });
  expect(result.statusCode).toBe(204);
  expect(
    (await admin.call("GET", "/tasks/" + task.id)).json().assigneeId,
  ).toBeNull();
}, 30000);
