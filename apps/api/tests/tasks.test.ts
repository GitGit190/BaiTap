import { it, expect } from "vitest";
import { fixture } from "./fixture";
it("T09-T14 T19 T26 covers concurrent writes, filtered pages, comments and soft deletion", async () => {
  const login = await fixture();
  const { call, project, pair, profile } = await login("admin");
  const viewer = await login("viewer");
  const other = project + "/teams/" + profile.projects[0].teams[1].teamId;
  expect(
    (
      await call(
        "GET",
        project + "/tasks?page=2&teamId=" + profile.projects[0].teams[0].teamId,
      )
    ).json().items,
  ).toHaveLength(5);
  const [a, b] = await Promise.all(
    [pair, other].map((p) => call("POST", p + "/tasks", { title: "Task" })),
  );
  expect(a.statusCode).toBe(201);
  expect(a.json().code).not.toBe(b.json().code);
  const path = "/tasks/" + a.json().id;
  expect(
    (await viewer.call("PATCH", path, { title: "wrong" }, 1)).statusCode,
  ).toBe(403);
  expect((await viewer.call("GET", "/tasks/" + b.json().id)).statusCode).toBe(
    404,
  );
  expect((await call("PATCH", path, { status: "DONE" }, 1)).statusCode).toBe(
    400,
  );
  const comment = await viewer.call("POST", path + "/comments", {
    body: "Hello",
  });
  expect(comment.statusCode).toBe(201);
  expect(
    (
      await call(
        "DELETE",
        "/tasks/" + b.json().id + "/comments/" + comment.json().id,
      )
    ).statusCode,
  ).toBe(404);
  const results = await Promise.all(
    ["DONE", "IN_REVIEW"].map((status) =>
      call("PATCH", path + "/status", { status }, 1),
    ),
  );
  expect(results.map((r) => r.statusCode).sort()).toEqual([200, 412]);
  expect((await call("GET", path + "/history")).json()).toHaveLength(2);
  expect((await call("DELETE", path, undefined, 2)).statusCode).toBe(204);
  expect((await call("GET", path)).statusCode).toBe(404);
  expect((await call("POST", path + "/restore", undefined, 3)).statusCode).toBe(
    200,
  );
  const moved = await call(
    "POST",
    path + "/move",
    { targetTeamId: profile.projects[0].teams[1].teamId },
    4,
  );
  expect(moved.json().code).toBe(a.json().code);
  expect((await call("GET", path + "/comments")).json()[0].body).toBe("Hello");
}, 30000);
