import { expect, it } from "vitest";
import type { Sprint, TaskCard } from "@colen/shared";
import { fixture } from "./fixture";
it("T14-T16 protects sprint scope and preserves the snapshot after completion", async () => {
  const admin = await (await fixture())("admin");
  const { call, pair, profile } = admin;
  const path = pair + "/sprints";
  const [s, a, b] = (await call("GET", path)).json<Sprint[]>();
  expect(
    (await call("POST", path + "/" + a.id + "/start", undefined, a.version))
      .statusCode,
  ).toBe(409);
  const tasks = (await call("GET", pair + "/board?sprintId=" + s.id)).json()
    .tasks as TaskCard[];
  expect(tasks.length).toBe(12);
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
