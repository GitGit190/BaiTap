import { expect, it } from "vitest";
import { legacyConfiguration } from "@colen/shared";
import { fixture } from "./fixture";
import type { Sprint } from "@colen/shared";

it("rejects deleting a field in use until its references are removed", async () => {
  const { call, project } = await (await fixture())("admin");
  const config = legacyConfiguration();
  config.fields.push({
    id: "summary", name: "Summary", type: "text", options: [], defaultValue: null,
    required: false, readOnly: false, visibleWhen: null, requiredWhen: null,
  });
  config.types[0].form = [{ id: "details", name: "", rows: [["summary"]] }];
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  const published = await call("POST", project + "/configuration/publish", {}, draft.json().version);
  expect(published.statusCode).toBe(200);
  const removed = structuredClone(config);
  removed.fields = [];
  removed.types[0].form = [];
  const rejected = await call("PUT", project + "/configuration/draft", removed, published.json().version);
  expect(rejected.statusCode).toBe(409);
  const detached = structuredClone(config);
  detached.types[0].form = [];
  const saved = await call("PUT", project + "/configuration/draft", detached, published.json().version);
  const applied = await call("POST", project + "/configuration/publish", {}, saved.json().version);
  expect(applied.statusCode).toBe(200);
  const deleted = await call("PUT", project + "/configuration/draft", removed, applied.json().version);
  expect(deleted.statusCode).toBe(200);
}, 60000);

it("only accepts types from the applied project configuration", async () => {
  const login = await fixture();
  const { call, project, pair } = await login("admin");
  const config = legacyConfiguration();
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  await call("POST", project + "/configuration/publish", {}, draft.json().version);
  const created = await call("POST", pair + "/tasks", { title: "Example" });
  const next = structuredClone(config);
  next.types = [{ id: "taskss", name: "Taskss", form: [] }];
  const saved = await call("PUT", project + "/configuration/draft", next, 2);
  const task = created.json();
  expect((await call("PATCH", "/tasks/" + task.id + "/task-type", {
    typeId: "taskss",
  }, task.version)).statusCode).toBe(404);
  const published = await call("POST", project + "/configuration/publish", {
    types: { task: "taskss" },
  }, saved.json().version);
  expect(published.statusCode).toBe(200);
  const current = (await call("GET", "/tasks/" + task.id)).json();
  expect(current.configured.typeId).toBe("taskss");
  expect((await call("PATCH", "/tasks/" + task.id + "/task-type", {
    typeId: "task",
  }, current.version)).statusCode).toBe(404);
}, 60000);

it("keeps the current status when changing task type and uses the project workflow", async () => {
  const login = await fixture();
  const { call, project, pair } = await login("admin");
  const config = legacyConfiguration();
  config.types.push({ id: "bug", name: "Bug", form: [] });
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  const published = await call("POST", project + "/configuration/publish", {}, draft.json().version);
  expect(published.statusCode).toBe(200);
  const created = await call("POST", pair + "/tasks", { title: "Example", typeId: "task" });
  const task = created.json();
  const moved = await call("PATCH", "/tasks/" + task.id + "/transition", { statusId: "IN_PROGRESS" }, task.version);
  expect(moved.statusCode).toBe(200);
  const changed = await call("PATCH", "/tasks/" + task.id + "/task-type", { typeId: "bug" }, moved.json().version);
  expect(changed.statusCode).toBe(200);
  expect(changed.json().configured).toMatchObject({ typeId: "bug", statusId: "IN_PROGRESS" });
  const completed = await call("PATCH", "/tasks/" + task.id + "/transition", { statusId: "DONE" }, changed.json().version);
  expect(completed.statusCode).toBe(200);
  expect(completed.json().configured.statusId).toBe("DONE");
}, 60000);

it("previews affected tasks and forms without changing the configuration", async () => {
  const login = await fixture();
  const { call, project, pair } = await login("admin");
  const config = legacyConfiguration();
  config.fields.push({
    id: "severity",
    name: "Severity",
    type: "text",
    options: [],
    defaultValue: null,
    required: false,
    readOnly: false,
    visibleWhen: null,
    requiredWhen: null,
  });
  config.types.push({
    ...structuredClone(config.types[0]),
    id: "request",
    name: "Request",
  });
  config.types[1].form = [
    { id: "details", name: "Details", rows: [["severity"]] },
  ];
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  const published = await call(
    "POST",
    project + "/configuration/publish",
    {},
    draft.json().version,
  );
  expect(published.statusCode).toBe(200);
  const task = await call("POST", pair + "/tasks", {
    title: "Affected task",
    typeId: "request",
  });
  expect(task.statusCode).toBe(201);
  const before = (await call("GET", project + "/configuration/draft")).json();
  const response = await call(
    "GET",
    project + "/configuration/impact/target?kind=field&id=severity",
  );
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
    taskCount: 1,
    tasks: [{ id: task.json().id, title: "Affected task" }],
    forms: [{ typeId: config.types[1].id, name: config.types[1].name }],
  });
  const unrelated = await call(
    "GET",
    project + "/configuration/impact/target?kind=field&id=unused",
  );
  expect(unrelated.json()).toEqual({ taskCount: 0, tasks: [], forms: [] });
  expect((await call("GET", project + "/configuration/draft")).json()).toEqual(
    before,
  );
});

it("R12-R23 publishes a draft, validates transitions and retains field history", async () => {
  const login = await fixture();
  const { call, project, pair } = await login("admin");
  const config = legacyConfiguration();
  config.fields.push({
    id: "severity",
    name: "Severity",
    type: "select",
    options: ["low", "high"],
    defaultValue: null,
    required: true,
    readOnly: false,
    visibleWhen: null,
    requiredWhen: null,
  });
  config.types[0].form = [
    { id: "details", name: "Details", rows: [["severity"]] },
  ];
  const edge = config.workflow.transitions.find(
    (e) => e.from === "TODO" && e.to === "DONE",
  )!;
  edge.requiredFieldIds = ["severity"];
  const original = await call("POST", pair + "/tasks", { title: "Existing" });
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  expect(draft.statusCode).toBe(200);
  expect(
    (await call("GET", project + "/configuration")).json().config,
  ).toBeNull();
  const published = await call(
    "POST",
    project + "/configuration/publish",
    {},
    draft.json().version,
  );
  expect(published.statusCode).toBe(200);
  const oldTask = await call("GET", "/tasks/" + original.json().id);
  expect(oldTask.json().configured.typeId).toBe("task");
  expect(oldTask.json().configurationType).toMatchObject({ id: "task", name: "Task" });
  const missing = await call("POST", pair + "/tasks", { title: "Missing" });
  expect(missing.statusCode).toBe(201);
  expect(
    (await call("PATCH", "/tasks/" + missing.json().id + "/transition",
      { statusId: "DONE" }, missing.json().version)).statusCode,
  ).toBe(422);
  const created = await call("POST", pair + "/tasks", {
    title: "Configured",
    typeId: "task",
    values: { severity: "high" },
  });
  expect(created.statusCode).toBe(201);
  expect(created.json().configurationType).toMatchObject({ id: "task", name: "Task" });
  const task = "/tasks/" + created.json().id;
  expect(
    (await call("PATCH", task + "/status", { status: "DONE" }, 1)).statusCode,
  ).toBe(409);
  expect(
    (await call("PATCH", task + "/transition", { statusId: "missing" }, 1))
      .statusCode,
  ).toBe(404);
  expect(
    (await call("PATCH", task + "/transition", { statusId: "DONE" }, 1))
      .statusCode,
  ).toBe(200);
  const history = (await call("GET", task + "/configuration-history")).json();
  expect(history).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: "field", change: expect.objectContaining({ after: "high" }) }),
      expect.objectContaining({ kind: "status", change: expect.objectContaining({ after: "Done" }) }),
    ]),
  );
  const query = new URLSearchParams({
    customFieldId: "severity",
    customOperator: "eq",
    customValue: JSON.stringify("high"),
    sortFieldId: "severity",
  });
  const list = (await call("GET", project + "/tasks?" + query)).json();
  expect(list.items.map((item: { id: string }) => item.id)).toContain(
    created.json().id,
  );
}, 60000);

it("R23 preserves closed sprint revisions and requires mappings for active tasks", async () => {
  const login = await fixture();
  const { call, project, pair } = await login("admin");
  const config = legacyConfiguration();
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  expect(
    (
      await call(
        "POST",
        project + "/configuration/publish",
        {},
        draft.json().version,
      )
    ).statusCode,
  ).toBe(200);
  const sprint = (await call("GET", pair + "/sprints"))
    .json<Sprint[]>()
    .find((item) => item.state === "ACTIVE")!;
  const created = await call("POST", pair + "/tasks", {
    title: "Historical",
    sprintId: sprint.id,
  });
  const task = created.json();
  const done = await call(
    "PATCH",
    "/tasks/" + task.id + "/transition",
    { statusId: "DONE" },
    task.version,
  );
  expect(done.statusCode).toBe(200);
  expect(
    (
      await call(
        "POST",
        pair + "/sprints/" + sprint.id + "/complete",
        undefined,
        sprint.version,
      )
    ).statusCode,
  ).toBe(200);
  const before = (await call("GET", "/tasks/" + task.id)).json();
  const next = structuredClone(config);
  next.types[0].id = "issue";
  next.types.push({
    ...structuredClone(next.types[0]),
    id: "request",
    name: "Request",
  });
  const saved = await call("PUT", project + "/configuration/draft", next, 2);
  expect(saved.statusCode).toBe(200);
  expect(
    (
      await call(
        "POST",
        project + "/configuration/publish",
        {},
        saved.json().version,
      )
    ).statusCode,
  ).toBe(409);
  expect((await call("GET", project + "/configuration")).json().revision).toBe(
    2,
  );
  expect(
    (
      await call(
        "POST",
        project + "/configuration/publish",
        { types: { task: "issue" } },
        saved.json().version,
      )
    ).statusCode,
  ).toBe(200);
  const historical = (await call("GET", "/tasks/" + task.id)).json();
  expect(historical.configured).toEqual(before.configured);
  expect(historical.configured.revision).toBe(2);
  const active = (
    await call("POST", pair + "/tasks", { title: "Current", typeId: "issue" })
  ).json();
  const changed = await call(
    "PATCH",
    "/tasks/" + active.id + "/task-type",
    { typeId: "request" },
    active.version,
  );
  expect(changed.statusCode).toBe(200);
  expect(changed.json().configured.typeId).toBe("request");
}, 60000);
