import { expect, it } from "vitest";
import { legacyConfiguration, withoutStatus } from "@colen/shared";
import { fixture } from "./fixture";
import { formWith } from "./forms";
import type { Sprint } from "@colen/shared";

it("rejects deleting a field in use until its references are removed", async () => {
  const { call, project } = await (await fixture())("admin");
  const config = legacyConfiguration();
  config.fields.push({
    id: "summary", name: "Summary", type: "text", options: [], defaultValue: null,
    required: false, readOnly: false, visibleWhen: null, requiredWhen: null,
  });
  config.forms = [formWith("summary")];
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  const published = await call("POST", project + "/configuration/publish", {}, draft.json().version);
  expect(published.statusCode).toBe(200);
  const removed = structuredClone(config);
  removed.fields = legacyConfiguration().fields;
  const rejected = await call("PUT", project + "/configuration/draft", removed, published.json().version);
  expect(rejected.statusCode).toBe(409);
  removed.forms = [];
  const deleted = await call("PUT", project + "/configuration/draft", removed, published.json().version);
  expect(deleted.statusCode).toBe(200);
  // Built-in fields stay, also while nothing uses them.
  removed.fields = removed.fields.slice(1);
  const builtin = await call("PUT", project + "/configuration/draft", removed, deleted.json().version);
  expect(builtin.statusCode).toBe(409);
}, 60000);

it("only accepts types from the applied project configuration", async () => {
  const login = await fixture();
  const { call, project, pair } = await login("admin");
  const config = legacyConfiguration();
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  await call("POST", project + "/configuration/publish", {}, draft.json().version);
  const created = await call("POST", pair + "/tasks", { title: "Example", description: "Summary" });
  const next = structuredClone(config);
  next.types = [{ ...config.types[0], id: "taskss", name: "Taskss" }];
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

it("keeps the current status when changing task type and follows the workflow of the new type", async () => {
  const login = await fixture();
  const { call, project, pair } = await login("admin");
  const config = legacyConfiguration();
  config.types.push({
    ...structuredClone(config.types[0]), id: "bug", name: "Bug",
  });
  config.types.push({
    id: "request", name: "Request",
    workflow: withoutStatus(structuredClone(config.types[0].workflow), "DONE"),
  });
  const bugEdges = config.types[1].workflow.transitions;
  config.types[1].workflow.transitions = bugEdges.filter((edge) => edge.to !== "IN_REVIEW");
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  const published = await call("POST", project + "/configuration/publish", {}, draft.json().version);
  expect(published.statusCode).toBe(200);
  const created = await call("POST", pair + "/tasks", { title: "Example", description: "Summary", typeId: "task" });
  const task = created.json();
  const moved = await call("PATCH", "/tasks/" + task.id + "/transition", { statusId: "IN_PROGRESS" }, task.version);
  expect(moved.statusCode).toBe(200);
  const changed = await call("PATCH", "/tasks/" + task.id + "/task-type", { typeId: "bug" }, moved.json().version);
  expect(changed.statusCode).toBe(200);
  expect(changed.json().configured).toMatchObject({ typeId: "bug", statusId: "IN_PROGRESS" });
  // Only the workflow of the new type decides where the task can go.
  expect((await call("PATCH", "/tasks/" + task.id + "/transition", { statusId: "IN_REVIEW" }, changed.json().version)).statusCode).toBe(404);
  const completed = await call("PATCH", "/tasks/" + task.id + "/transition", { statusId: "DONE" }, changed.json().version);
  expect(completed.statusCode).toBe(200);
  expect(completed.json().configured.statusId).toBe("DONE");
  // A type without the current status starts the task over instead of leaving it stuck.
  const restarted = await call("PATCH", "/tasks/" + task.id + "/task-type", { typeId: "request" }, completed.json().version);
  expect(restarted.statusCode).toBe(200);
  expect(restarted.json().configured).toMatchObject({ typeId: "request", statusId: "TODO" });
  expect(restarted.json().status).toBe("TODO");
  const history = (await call("GET", "/tasks/" + task.id + "/configuration-history")).json();
  expect(history).toEqual(expect.arrayContaining([
    expect.objectContaining({ kind: "status", change: { attribute: "status", before: "Done", after: "To Do" } }),
  ]));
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
  config.forms = [{ ...formWith("severity"), typeId: "request" }];
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  const published = await call(
    "POST",
    project + "/configuration/publish",
    {},
    draft.json().version,
  );
  expect(published.statusCode).toBe(200);
  const task = await call("POST", pair + "/tasks", {
    title: "Affected task", description: "Summary",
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
    forms: [{ formId: config.forms[0].id, name: config.forms[0].name }],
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
  config.forms = [formWith("severity")];
  const edge = config.types[0].workflow.transitions.find(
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
  const missing = await call("POST", pair + "/tasks", { title: "Missing", description: "Summary" });
  expect(missing.statusCode).toBe(201);
  expect(
    (await call("PATCH", "/tasks/" + missing.json().id + "/transition",
      { statusId: "DONE" }, missing.json().version)).statusCode,
  ).toBe(422);
  const created = await call("POST", pair + "/tasks", {
    title: "Configured", description: "Summary",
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
    title: "Historical", description: "Summary",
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
    await call("POST", pair + "/tasks", { title: "Current", description: "Summary", typeId: "issue" })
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

it("keeps edits in a draft until they are applied and can discard them", async () => {
  const { call, project, pair } = await (await fixture())("admin");
  const config = legacyConfiguration();
  const first = await call("PUT", project + "/configuration/draft", config, 0);
  const published = await call("POST", project + "/configuration/publish", {}, first.json().version);
  const task = (await call("POST", pair + "/tasks", { title: "Example", description: "Summary" })).json();
  const edited = structuredClone(config);
  edited.statuses[0].name = "Queued";
  edited.types[0].workflow = withoutStatus(edited.types[0].workflow, "TODO");
  edited.types[0].workflow.initialStatusId = "IN_PROGRESS";
  const draft = await call("PUT", project + "/configuration/draft", edited, published.json().version);
  expect(draft.json()).toMatchObject({ hasDraft: true, issues: [] });
  expect((await call("GET", project + "/configuration")).json().config.statuses[0].name).toBe("To Do");
  expect((await call("GET", "/tasks/" + task.id)).json().configurationStatus.name).toBe("To Do");
  const impact = (await call("GET", project + "/configuration/impact")).json();
  expect(impact).toMatchObject({ missingTypes: [], missingStatuses: [] });
  expect(impact.strandedCount).toBeGreaterThan(0);
  expect((await call("DELETE", project + "/configuration/draft", undefined, 0)).statusCode).toBe(412);
  const discarded = await call("DELETE", project + "/configuration/draft", undefined, draft.json().version);
  expect(discarded.statusCode).toBe(200);
  expect(discarded.json()).toMatchObject({ hasDraft: false, config: { statuses: config.statuses } });
  const again = await call("PUT", project + "/configuration/draft", config, discarded.json().version);
  expect(again.json().hasDraft).toBe(false);
}, 60000);

it("limits a transition to managers, admins or chosen people", async () => {
  const login = await fixture();
  const admin = await login("admin"), member = await login("minh");
  const { call, project, pair } = admin;
  const config = legacyConfiguration();
  const edge = (from: string, to: string) =>
    config.types[0].workflow.transitions.find((item) => item.from === from && item.to === to)!;
  edge("TODO", "DONE").actor = "admin";
  edge("TODO", "IN_REVIEW").actor = "manager";
  Object.assign(edge("TODO", "IN_PROGRESS"), { actor: "people", actorIds: [admin.profile.user.id] });
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  expect((await call("POST", project + "/configuration/publish", {}, draft.json().version)).statusCode).toBe(200);
  const task = (await call("POST", pair + "/tasks", { title: "Example", description: "Summary" })).json();
  const targets = (value: { configurationTransitions: { to: string }[] }) =>
    value.configurationTransitions.map((item) => item.to).sort();
  expect(targets(task)).toEqual(["DONE", "IN_PROGRESS", "IN_REVIEW"]);
  const seen = (await member.call("GET", "/tasks/" + task.id)).json();
  expect(targets(seen)).toEqual(["IN_REVIEW"]);
  const move = (statusId: string) =>
    member.call("PATCH", "/tasks/" + task.id + "/transition", { statusId }, task.version);
  expect((await move("DONE")).statusCode).toBe(403);
  expect((await move("IN_PROGRESS")).statusCode).toBe(403);
  expect((await move("IN_REVIEW")).statusCode).toBe(200);
}, 60000);
