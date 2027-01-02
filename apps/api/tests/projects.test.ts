import { it, expect } from "vitest";
import { fixture } from "./fixture";

it("stores only system avatar ids on projects and teams", async () => {
  const login = await fixture();
  const { call } = await login("admin");
  const createdProject = await call("POST", "/projects", {
    key: "AVATAR",
    name: "Avatar project",
  });
  expect(createdProject.statusCode).toBe(201);
  expect(createdProject.json().avatarId).toBe("avatar-01");
  const projectPath = "/projects/" + createdProject.json().id;
  expect(
    (await call("PATCH", projectPath, { avatarId: "avatar-40" })).json()
      .avatarId,
  ).toBe("avatar-40");
  expect(
    (
      await call("PATCH", projectPath, { name: "Renamed avatar project" })
    ).json().avatarId,
  ).toBe("avatar-40");
  expect(
    (await call("PATCH", projectPath, { avatarId: "custom-upload.svg" }))
      .statusCode,
  ).toBe(400);

  const createdTeam = await call("POST", "/teams", {
    name: "Avatar team",
    type: "FUNCTIONAL",
  });
  expect(createdTeam.statusCode).toBe(201);
  expect(createdTeam.json().avatarId).toBe("avatar-01");
  const teamPath = "/teams/" + createdTeam.json().id;
  expect(
    (await call("PATCH", teamPath, { avatarId: "avatar-22" })).json().avatarId,
  ).toBe("avatar-22");
  expect(
    (await call("PATCH", teamPath, { name: "Renamed avatar team" })).json()
      .avatarId,
  ).toBe("avatar-22");
  expect(
    (await call("PATCH", teamPath, { avatarId: "custom-upload.svg" }))
      .statusCode,
  ).toBe(400);
  expect(
    (await call("GET", "/teams"))
      .json()
      .find((team: { id: string }) => team.id === createdTeam.json().id)
      .avatarId,
  ).toBe("avatar-22");
  const linked = await call("POST", projectPath + "/teams", {
    teamId: createdTeam.json().id,
  });
  expect(linked.json().avatarId).toBe("avatar-22");
  const projects = (await call("GET", "/projects")).json();
  expect(
    projects.find(
      (item: { id: string }) => item.id === projectPath.split("/").at(-1),
    ).avatarId,
  ).toBe("avatar-40");
}, 30000);

it("updates team membership in bulk and rolls back blocked removals", async () => {
  const login = await fixture();
  const { call, pair, profile } = await login("admin");
  const member = await login("an");
  const roster = "/teams/" + pair.split("/").at(-1) + "/members";
  const adminId = profile.user.id;
  const memberId = member.profile.user.id;
  const inactiveId = "11111111-1111-4111-8111-111111111111";
  const original = (await call("GET", roster)).json();
  const add = { action: "add", userIds: [adminId, memberId, adminId] };
  expect((await member.call("POST", roster, add)).statusCode).toBe(403);
  expect(
    (
      await call("POST", roster, {
        action: "add",
        userIds: [adminId, inactiveId],
      })
    ).statusCode,
  ).toBe(404);
  expect((await call("GET", roster)).json()).toEqual(original);
  expect((await call("POST", roster, add)).statusCode).toBe(204);
  const updated = (await call("GET", roster)).json();
  expect(updated).toEqual([
    ...original,
    expect.objectContaining({ userId: adminId, jobTitle: null }),
  ]);
  const blocked = await call("POST", roster, {
    action: "remove",
    userIds: [adminId, memberId],
  });
  expect(blocked.statusCode).toBe(409);
  expect(blocked.json().error.code).toBe("MEMBER_IN_PROJECT");
  expect((await call("GET", roster)).json()).toEqual(updated);
  expect(
    (await call("POST", roster, { action: "remove", userIds: [adminId] }))
      .statusCode,
  ).toBe(204);
  expect((await call("GET", roster)).json()).toEqual(original);
}, 30000);

it("lets only admins delete teams that are not linked to projects", async () => {
  const login = await fixture();
  const { call, pair, profile } = await login("admin");
  const member = await login("an");
  const created = await call("POST", "/teams", {
    name: "Temporary team",
    type: "FUNCTIONAL",
  });
  expect(created.statusCode).toBe(201);
  const path = "/teams/" + created.json().id;
  expect((await call("PATCH", path, { name: "Updated team" })).statusCode).toBe(
    200,
  );
  expect(
    (
      await call("PUT", path + "/members/" + profile.user.id, {
        jobTitle: null,
      })
    ).statusCode,
  ).toBe(200);
  expect((await member.call("DELETE", path)).statusCode).toBe(403);
  const linked = await call("DELETE", "/teams/" + pair.split("/").at(-1));
  expect(linked.statusCode).toBe(409);
  expect(linked.json().error.code).toBe("TEAM_IN_PROJECT");
  expect((await call("DELETE", path)).statusCode).toBe(204);
  expect((await call("GET", path + "/members")).statusCode).toBe(404);
  expect((await call("GET", pair + "/members")).statusCode).toBe(200);
}, 30000);

it("stores optional team descriptions and filters the directory before paging", async () => {
  const login = await fixture();
  const { call, pair } = await login("admin");
  const member = await login("an");
  const initialDescription = "Customer support and product operations.";
  const input = {
    name: "Support operations",
    type: "CROSS_FUNCTIONAL",
    description: initialDescription,
  };
  expect((await member.call("POST", "/teams", input)).statusCode).toBe(403);
  expect(
    (await call("POST", "/teams", { ...input, description: 42 })).statusCode,
  ).toBe(400);
  const created = await call("POST", "/teams", input);
  expect(created.statusCode).toBe(201);
  const { id } = created.json();
  const path = "/teams/" + id;
  const directory = "/directory/teams?pageSize=1&teamId=";
  const filtered = await call("GET", directory + id);
  expect(filtered.statusCode).toBe(200);
  expect(filtered.json().items).toEqual([
    { id, ...input, avatarId: "avatar-01", members: [] },
  ]);
  expect(filtered.json().meta.total).toBe(1);
  expect((await member.call("GET", directory + id)).statusCode).toBe(403);
  expect((await call("GET", directory + "invalid")).statusCode).toBe(400);
  const oldTeamId = pair.split("/").at(-1);
  expect(
    (await call("GET", directory + oldTeamId)).json().items[0],
  ).not.toHaveProperty("description");
  expect(
    (await member.call("PATCH", path, { description: null })).statusCode,
  ).toBe(403);
  expect(
    (await call("PATCH", path, { description: "a".repeat(501) })).statusCode,
  ).toBe(400);
  expect(
    (await call("PATCH", path, { name: "Operations" })).json().description,
  ).toBe(initialDescription);
  expect(
    (await call("PATCH", path, { description: "Updated scope" })).json()
      .description,
  ).toBe("Updated scope");
  expect((await call("PATCH", path, { description: null })).statusCode).toBe(
    200,
  );
  expect(
    (await call("GET", directory + id)).json().items[0].description,
  ).toBeNull();
}, 30000);

it("T05-T08 isolates memberships, permissions and archived resources", async () => {
  const login = await fixture();
  const { call, project, pair, profile } = await login("admin");
  const manager = await login("minh");
  const member = await login("an");
  for (const [resource, total] of [
    ["users", 500],
    ["teams", 100],
  ] as const) {
    const path =
      "/directory/" + resource + "?pageSize=40&page=" + Math.ceil(total / 40);
    const result = (await call("GET", path)).json();
    expect(result.meta.total).toBe(total);
    expect(result.items).toHaveLength(total % 40 || 40);
    expect((await member.call("GET", path)).statusCode).toBe(403);
  }
  for (const search of [" ALEX ", "ADMIN%40COLEN.TEST"]) {
    const result = (
      await call("GET", "/directory/users?role=ADMIN&q=" + search)
    ).json();
    expect(result.meta.total).toBe(1);
    expect(result.items[0].email).toBe("admin@colen.test");
  }
  const noMatch = (
    await call("GET", "/directory/users?role=MEMBER&q=alex")
  ).json();
  expect(noMatch.meta.total).toBe(0);
  const created = (
    await call("POST", "/users", {
      displayName: "Edit Example",
      email: "edit-example@colen.test",
      password: "OnlyForTest123!",
      role: "MEMBER",
    })
  ).json();
  const userPath = "/users/" + created.id;
  expect(
    (await member.call("PATCH", userPath, { role: "ADMIN" })).statusCode,
  ).toBe(403);
  expect(
    (await call("PATCH", "/users/" + profile.user.id, { role: "MEMBER" }))
      .statusCode,
  ).toBe(409);
  expect(
    (await call("PATCH", userPath, { email: "ADMIN@COLEN.TEST" })).statusCode,
  ).toBe(409);
  const update = await call("PATCH", userPath, {
    displayName: "Updated Example",
    email: "UPDATED@COLEN.TEST",
    role: "ADMIN",
    disabled: true,
  });
  expect(update.statusCode).toBe(200);
  expect(update.json()).toMatchObject({
    displayName: "Updated Example",
    email: "updated@colen.test",
    role: "ADMIN",
    disabledAt: expect.any(String),
  });
  expect(update.json()).not.toHaveProperty("passwordHash");
  const ownTasks = (await manager.call("GET", "/me/tasks")).json();
  expect(ownTasks.length).toBeGreaterThan(0);
  expect(
    ownTasks.every(
      (task: { assigneeId: string; projectTeamId: string }) =>
        task.assigneeId === manager.profile.user.id &&
        manager.profile.projects.some((project) =>
          project.teams.some((pair) => pair.id === task.projectTeamId),
        ),
    ),
  ).toBe(true);
  const ownTeams = (await manager.call("GET", "/me/teams")).json();
  expect(ownTeams).toHaveLength(2);
  expect(ownTeams.map((team: { name: string }) => team.name)).toContain("Web");
  const other = project + "/teams/" + profile.projects[0].teams[1].teamId;
  expect((await manager.call("GET", other + "/members")).statusCode).toBe(404);
  expect((await member.call("GET", project + "/members")).statusCode).toBe(403);
  expect(
    (
      await manager.call(
        "GET",
        "/projects/" + profile.projects[1].id + "/members",
      )
    ).statusCode,
  ).toBe(403);
  const permissions =
    project + "/members/" + member.profile.user.id + "/permissions";
  const patch = {
    permissions: ["VIEW_TASK", "ADD_COMMENT"],
    preset: "BASE_MEMBER",
  };
  expect(
    (await manager.call("PUT", permissions, { ...patch, preset: "MANAGER" }, 1))
      .statusCode,
  ).toBe(403);
  expect((await manager.call("PUT", permissions, patch, 1)).statusCode).toBe(
    200,
  );
  expect((await manager.call("PUT", permissions, patch, 1)).statusCode).toBe(
    412,
  );
  expect((await member.call("GET", project)).json().permissions).toEqual(
    patch.permissions,
  );
  expect(
    (await call("GET", project + "/audit-logs")).json().items[0].action,
  ).toBe("project.permissionsChanged");
  expect((await call("POST", project + "/archive")).statusCode).toBe(409);
  const p = (
    await call("POST", "/projects", { name: "Project", key: "TEST" })
  ).json();
  const path = "/projects/" + p.id;
  const userId = member.profile.user.id;
  const teamId = profile.projects[0].teams[0].teamId;
  expect((await call("POST", path + "/teams", { teamId })).statusCode).toBe(
    201,
  );
  expect((await call("POST", path + "/teams", { teamId })).statusCode).toBe(
    409,
  );
  const roster = "/teams/" + teamId + "/members";
  expect((await manager.call("GET", roster)).statusCode).toBe(403);
  expect((await call("GET", roster)).json()).toContainEqual(
    expect.objectContaining({ userId }),
  );
  const link = path + "/teams/" + teamId + "/members/" + userId;
  expect((await call("PUT", link)).statusCode).toBe(422);
  expect(
    (await call("POST", path + "/members", { userId, preset: "BASE_MEMBER" }))
      .statusCode,
  ).toBe(201);
  expect((await call("PUT", link)).statusCode).toBe(200);
  expect((await call("POST", path + "/archive")).statusCode).toBe(200);
  expect((await call("PATCH", path, { name: "changed" })).statusCode).toBe(409);
  expect(
    (await call("GET", pair + "/members/" + userId + "/impact")).json()
      .assignedCount,
  ).toBeGreaterThan(0);
  expect(
    (
      await call("POST", pair + "/members/" + userId + "/remove", {
        replacementId: manager.profile.user.id,
      })
    ).statusCode,
  ).toBe(204);
  expect((await member.call("GET", pair + "/members")).statusCode).toBe(404);
}, 30000);

it("updates a project key even after tasks exist and rejects duplicate keys", async () => {
  const login = await fixture();
  const { call, project, pair, profile } = await login("admin");
  const otherKey = profile.projects.find(
    (p) => "/projects/" + p.id !== project,
  )?.key;
  expect(otherKey).toBeTruthy();

  const duplicate = await call("PATCH", project, { key: otherKey });
  expect(duplicate.statusCode).toBe(409);
  expect(duplicate.json().error.code).toBe("KEY_IN_USE");

  const createdTask = await call("POST", pair + "/tasks", {
    title: "Task before key rename",
  });
  expect(createdTask.statusCode).toBe(201);
  const oldCode = createdTask.json().code as string;
  const suffix = oldCode.slice(oldCode.indexOf("-"));

  const renamed = await call("PATCH", project, { key: "RENAMED" });
  expect(renamed.statusCode).toBe(200);
  expect(renamed.json().key).toBe("RENAMED");

  const taskDetail = await call("GET", "/tasks/" + createdTask.json().id);
  expect(taskDetail.statusCode).toBe(200);
  expect(taskDetail.json().code).toBe("RENAMED" + suffix);
}, 30000);
