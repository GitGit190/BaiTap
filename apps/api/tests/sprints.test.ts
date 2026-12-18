import { expect, it } from "vitest";
import type { Sprint, TaskCard } from "@colen/shared";
import { fixture } from "./fixture";
it("T14-T16 protects sprint scope and preserves the snapshot after completion", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const { call, pair, profile, project } = admin;
  const path = pair + "/sprints";
  const [s, a, b] = (await call("GET", path)).json<Sprint[]>();
  expect(
    (await call("POST", path + "/" + a.id + "/start", undefined, a.version))
      .statusCode,
  ).toBe(409);
  const tasks = (await call("GET", pair + "/board?sprintId=" + s.id)).json()
    .tasks as TaskCard[];
  expect(tasks.length).toBe(12);
  const projectSprints = (await call("GET", project + "/sprints")).json<
    Sprint[]
  >();
  expect(new Set(projectSprints.map((sprint) => sprint.projectTeamId))).toEqual(
    new Set(profile.projects[0].teams.map((team) => team.id)),
  );
  const member = await login("minh");
  expect((await member.call("GET", project + "/sprints")).statusCode).toBe(403);
  const checkout = profile.projects[0].teams.find(
    (team) => team.name === "Checkout",
  )!;
  const checkoutSprint = projectSprints.find(
    (sprint) => sprint.projectTeamId === checkout.id,
  )!;
  const checkoutTasks =
    project +
    "/teams/" +
    checkout.teamId +
    "/sprints/" +
    checkoutSprint.id +
    "/tasks";
  expect((await call("GET", checkoutTasks)).statusCode).toBe(200);
  expect((await member.call("GET", checkoutTasks)).statusCode).toBe(404);
  expect(
    (await call("GET", path + "/" + checkoutSprint.id + "/tasks")).statusCode,
  ).toBe(404);
  const detail = path + "/" + s.id + "/tasks";
  const first = (await call("GET", detail + "?pageSize=5")).json();
  const second = (await call("GET", detail + "?pageSize=5&page=2")).json();
  expect(first.meta).toMatchObject({ total: 12, totalPages: 3 });
  expect(first.items).toHaveLength(5);
  expect(first.items.map((task: TaskCard) => task.id)).not.toContain(
    second.items[0].id,
  );
  expect((await call("GET", detail)).json().items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ assigneeId: null }),
      expect.objectContaining({ assigneeName: expect.any(String) }),
    ]),
  );
  const other = profile.projects[1];
  const otherSprint = (
    await call(
      "GET",
      "/projects/" + other.id + "/teams/" + other.teams[0].teamId + "/sprints",
    )
  ).json()[0];
  expect(
    (
      await call(
        "PATCH",
        "/tasks/" + tasks[0].id + "/sprint",
        { sprintId: otherSprint.id },
        tasks[0].version,
      )
    ).statusCode,
  ).toBe(422);
  for (const t of tasks.filter((t) => t.status !== "DONE").slice(0, 3)) {
    expect(
      (
        await call(
          "PATCH",
          "/tasks/" + t.id + "/status",
          { status: "DONE" },
          t.version,
        )
      ).statusCode,
    ).toBe(200);
  }
  const before = (await call("GET", pair + "/backlog")).json().length;
  const close = await call(
    "POST",
    path + "/" + s.id + "/complete",
    undefined,
    s.version,
  );
  expect(close.json()).toMatchObject({
    done: 8,
    total: 12,
    returnedToBacklog: 4,
  });
  expect((await call("GET", pair + "/backlog")).json().length).toBe(before + 4);
  const historical = (await call("GET", detail)).json();
  expect(historical.sprint.state).toBe("COMPLETED");
  expect(historical.items).toHaveLength(12);
  expect(
    historical.items.filter((task: TaskCard) => task.status !== "DONE"),
  ).toHaveLength(4);
  expect(historical.items[0]).not.toHaveProperty("title");
  const report = async () =>
    (await call("GET", path + "/" + s.id + "/report")).json();
  const saved = await report();
  expect(saved.progress.percent).toBe(67);
  expect(saved.daily.at(-1).done).toBe(8);
  const starts = await Promise.all(
    [a, b].map((x) =>
      call("POST", path + "/" + x.id + "/start", undefined, x.version),
    ),
  );
  expect(starts.map((r) => r.statusCode).sort()).toEqual([200, 409]);
  expect(await report()).toEqual(saved);
  const done = tasks.find((t) => t.status === "DONE")!;
  expect(
    (
      await call(
        "PATCH",
        "/tasks/" + done.id + "/status",
        { status: "TODO" },
        done.version,
      )
    ).statusCode,
  ).toBe(409);
}, 30000);
