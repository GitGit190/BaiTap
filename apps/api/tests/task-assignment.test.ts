import { expect, it } from "vitest";
import { fixture } from "./fixture";

it("keeps task teams and assignees within the same project-team pair", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const { call, project, profile, pair } = admin;
  const teams = profile.projects[0].teams;
  const other = project + "/teams/" + teams[1].teamId;
  const members = (await call("GET", pair + "/members")).json();
  const others = (await call("GET", other + "/members")).json();
  const outsider = others.find(
    (user: { id: string }) =>
      !members.some((member: { id: string }) => member.id === user.id),
  );
  expect(outsider).toBeDefined();
  const invalid = await call("POST", pair + "/tasks", {
    title: "Invalid cross-team assignment",
    assigneeId: outsider.id,
  });
  expect(invalid.statusCode).toBe(422);
  expect(invalid.json().error.code).toBe("ASSIGNEE_OUTSIDE_TEAM");
  const created = await call("POST", pair + "/tasks", {
    title: "Assignment boundary",
    assigneeId: members[0].id,
  });
  expect(created.statusCode).toBe(201);
  const task = created.json();
  const path = "/tasks/" + task.id;
  expect(
    (
      await call(
        "PATCH",
        path + "/assignee",
        {
          assigneeId: outsider.id,
        },
        task.version,
      )
    ).statusCode,
  ).toBe(422);
  expect((await call("GET", path)).json().assigneeId).toBe(members[0].id);
  const moved = await call(
    "POST",
    path + "/move",
    {
      targetTeamId: teams[1].teamId,
    },
    task.version,
  );
  expect(moved.statusCode).toBe(200);
  expect(moved.json().projectTeamId).toBe(teams[1].id);
  expect(moved.json().assigneeId).toBe(
    others.some((user: { id: string }) => user.id === members[0].id)
      ? members[0].id
      : null,
  );
  const foreign = profile.projects.find((candidate) =>
    candidate.teams.some(
      (team) => !teams.some((local) => local.teamId === team.teamId),
    ),
  )!;
  const foreignTeam = foreign.teams.find(
    (team) => !teams.some((local) => local.teamId === team.teamId),
  )!;
  expect(
    (
      await call("POST", project + "/teams/" + foreignTeam.teamId + "/tasks", {
        title: "Invalid project team",
      })
    ).statusCode,
  ).toBe(404);
  expect(
    (
      await call(
        "POST",
        path + "/move",
        {
          targetTeamId: foreignTeam.teamId,
        },
        moved.json().version,
      )
    ).statusCode,
  ).toBe(404);
}, 30000);
