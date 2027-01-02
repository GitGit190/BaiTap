import { expect, it } from "vitest";
import {
  ATTACHMENT_MAX_BYTES,
  ASSIGNEE_FIELD_ID,
  DUE_DATE_FIELD_ID,
  legacyConfiguration,
  PRIORITY_FIELD_ID,
  priority,
  SUMMARY_FIELD_ID,
  type TaskConfiguration,
} from "@colen/shared";
import { fixture } from "./fixture";
import { customField, formWith } from "./forms";

async function publish(
  { call, project }: Awaited<ReturnType<Awaited<ReturnType<typeof fixture>>>>,
  config: TaskConfiguration,
  version = 0,
) {
  const draft = await call("PUT", project + "/configuration/draft", config, version);
  expect(draft.statusCode).toBe(200);
  const published = await call("POST", project + "/configuration/publish", {}, draft.json().version);
  expect(published.statusCode).toBe(200);
}

it("creates tasks from any form of a type and checks that form's required fields", async () => {
  const admin = await (await fixture())("admin");
  const { call, pair, project } = admin;
  const config = legacyConfiguration();
  config.types.push({ ...structuredClone(config.types[0]), id: "bug", name: "Bug" });
  config.fields.push(customField("steps", "textarea"));
  const quick = { ...formWith(), id: "quick", name: "Quick" };
  const full = { ...formWith("steps"), id: "full", name: "Full" };
  for (const field of full.fields) field.required = true;
  config.forms = [quick, full];
  await publish(admin, config);

  const untold = await call("POST", pair + "/tasks", { title: "Quick task", formId: "quick" });
  expect(untold.statusCode).toBe(422);
  expect(untold.json().error.fields).toEqual({ [SUMMARY_FIELD_ID]: "REQUIRED_FIELD" });
  const simple = await call("POST", pair + "/tasks", {
    title: "Quick task", description: "Summary", formId: "quick",
  });
  expect(simple.statusCode).toBe(201);
  expect(simple.json().configured).toMatchObject({ typeId: "task", formId: "quick" });

  const incomplete = await call("POST", pair + "/tasks", { title: "Full task", formId: "full" });
  expect(incomplete.statusCode).toBe(422);
  expect(incomplete.json().error.fields).toEqual({
    [SUMMARY_FIELD_ID]: "REQUIRED_FIELD",
    steps: "REQUIRED_FIELD",
  });
  const complete = await call("POST", pair + "/tasks", {
    title: "Full task", description: "Summary", formId: "full", values: { steps: "**One**" },
  });
  expect(complete.statusCode).toBe(201);
  const task = complete.json();
  const cleared = await call("PATCH", "/tasks/" + task.id, { description: " " }, task.version);
  expect(cleared.statusCode).toBe(422);
  expect(cleared.json().error.fields).toEqual({ [SUMMARY_FIELD_ID]: "REQUIRED_FIELD" });
  expect((await call("GET", "/tasks/" + task.id + "/configuration")).json().form.id).toBe("full");
  expect((await call("PATCH", "/tasks/" + task.id + "/configured-values", { steps: null }, task.version)).statusCode).toBe(422);

  expect((await call("POST", pair + "/tasks", { title: "Wrong", typeId: "bug", formId: "full" })).statusCode).toBe(422);
  expect((await call("POST", pair + "/tasks", { title: "Gone", formId: "missing" })).statusCode).toBe(404);

  const impact = project + "/configuration/impact/target?kind=form&id=full";
  expect((await call("GET", impact)).json()).toMatchObject({
    taskCount: 1, tasks: [{ id: task.id }], forms: [{ formId: "full", name: "Full" }],
  });
  const changed = await call("PATCH", "/tasks/" + task.id + "/task-type", { typeId: "bug" }, task.version);
  expect(changed.statusCode).toBe(200);
  expect(changed.json().configured.formId).toBeUndefined();
  expect(changed.json().configured.values.steps).toBe("**One**");
}, 60000);

it("applies form defaults to new tasks and keeps read-only values", async () => {
  const admin = await (await fixture())("admin");
  const { call, pair } = admin;
  const config = legacyConfiguration();
  config.fields.push(customField("channel", "text"), customField("level", "text"));
  const before = { ...formWith("level"), id: "main" };
  config.forms = [before];
  await publish(admin, config);
  const input = { title: "Task", description: "Summary" };
  const old = (await call("POST", pair + "/tasks", input)).json();

  const form = { ...formWith("channel", "level"), id: "main" };
  Object.assign(form.fields.find((item) => item.fieldId === "channel")!, { defaultValue: "Web", readOnly: true });
  form.fields.find((item) => item.fieldId === "level")!.defaultValue = "Medium";
  config.forms = [form];
  const edge = config.types[0].workflow.transitions.find((item) => item.from === "TODO" && item.to === "DONE")!;
  edge.requiredFieldIds = ["channel"];
  await publish(admin, config, 2);

  const created = await call("POST", pair + "/tasks", input);
  expect(created.json().configured.values).toEqual({ channel: "Web", level: "Medium" });
  const cleared = await call("POST", pair + "/tasks", { ...input, values: { level: null } });
  expect(cleared.json().configured.values).toEqual({ channel: "Web", level: null });
  const forged = await call("POST", pair + "/tasks", { ...input, values: { channel: "Phone" } });
  expect(forged.statusCode).toBe(422);
  expect(forged.json().error.fields).toEqual({ channel: "READ_ONLY_FIELD" });

  const task = created.json();
  const values = "/tasks/" + task.id + "/configured-values";
  expect((await call("PATCH", values, { channel: "Phone" }, task.version)).statusCode).toBe(422);
  expect((await call("PATCH", values, { channel: "Web", level: "High" }, task.version)).statusCode).toBe(200);

  // Existing tasks get no defaults, and can fill a read-only field only when a transition needs it.
  const current = (await call("GET", "/tasks/" + old.id)).json();
  expect(current.configured.values).toEqual({ channel: null, level: null });
  expect((await call("PATCH", "/tasks/" + old.id + "/configured-values", { channel: "Web" }, current.version)).statusCode).toBe(422);
  expect((await call("PATCH", "/tasks/" + old.id + "/transition", { statusId: "DONE", values: { channel: "Web" } }, current.version)).statusCode).toBe(200);
}, 60000);

it("validates choices against the options of the chosen form", async () => {
  const admin = await (await fixture())("admin");
  const { call, pair, project } = admin;
  const config = legacyConfiguration();
  config.fields.push(customField("level", "radio"));
  const form = (id: string, options: string[]) => {
    const next = { ...formWith("level"), id, name: id };
    next.fields.find((item) => item.fieldId === "level")!.options = options;
    return next;
  };
  config.forms = [form("bug", ["Low", "High"]), form("request", ["Later", "Now"])];
  await publish(admin, config);
  const create = (formId: string, level: string) => call("POST", pair + "/tasks", {
    title: "Task", description: "Summary", formId, values: { level },
  });
  const bug = await create("bug", "High");
  expect(bug.statusCode).toBe(201);
  expect((await create("request", "Now")).statusCode).toBe(201);
  expect((await create("request", "High")).statusCode).toBe(422);
  const filter = (value: string) => call("GET", project + "/tasks?" + new URLSearchParams({
    customFieldId: "level", customOperator: "eq", customValue: JSON.stringify(value),
  }));
  expect((await filter("Now")).json().items).toHaveLength(1);
  expect((await filter("Never")).statusCode).toBe(422);

  // Deleting a form moves its tasks to another one, and they keep their choice until it is changed.
  config.forms = [form("request", ["Later", "Now"])];
  await publish(admin, config, 2);
  const moved = (await call("GET", "/tasks/" + bug.json().id)).json();
  expect(moved.configured.values.level).toBe("High");
  const started = await call("PATCH", "/tasks/" + moved.id + "/transition", { statusId: "IN_PROGRESS" }, moved.version);
  expect(started.statusCode).toBe(200);
  const values = "/tasks/" + moved.id + "/configured-values";
  expect((await call("PATCH", values, { level: "Low" }, started.json().version)).statusCode).toBe(422);
  expect((await call("PATCH", values, { level: "Later" }, started.json().version)).statusCode).toBe(200);
}, 60000);

it("rejects publishing a form without its title and summary", async () => {
  const { call, project } = await (await fixture())("admin");
  const config = legacyConfiguration();
  config.forms = [{ ...formWith(), fields: [], layout: [] }];
  const draft = await call("PUT", project + "/configuration/draft", config, 0);
  expect(draft.json().issues).toContain("MISSING_SYSTEM_FIELD");
  expect((await call("POST", project + "/configuration/publish", {}, draft.json().version)).statusCode).toBe(422);
}, 60000);

it("uploads files, links them to one task and limits who can download them", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const { call, pair, upload } = admin;
  const config = legacyConfiguration();
  config.fields.push(customField("files", "attachment"));
  config.forms = [formWith("files")];
  await publish(admin, config);

  const uploaded = await upload(pair + "/attachments", "báo cáo.txt", Buffer.from("hello"));
  expect(uploaded.statusCode).toBe(201);
  const file = uploaded.json();
  expect(file).toMatchObject({ name: "báo cáo.txt", size: 5 });
  const member = await login("minh");
  expect((await member.call("GET", "/attachments/" + file.id)).statusCode).toBe(404);

  const created = await call("POST", pair + "/tasks", { title: "With file", description: "Summary", values: { files: [file.id] } });
  expect(created.statusCode).toBe(201);
  expect((await call("GET", "/tasks/" + created.json().id + "/attachments")).json()).toEqual([file]);
  const download = await call("GET", "/attachments/" + file.id);
  expect(download.body).toBe("hello");
  expect(download.headers["content-disposition"]).toContain("attachment;");
  expect(download.headers["x-content-type-options"]).toBe("nosniff");

  // A file belongs to a single task, and unknown files are rejected.
  for (const id of [file.id, crypto.randomUUID()])
    expect((await call("POST", pair + "/tasks", { title: "Reuse", description: "Summary", values: { files: [id] } })).statusCode).toBe(422);
  expect((await upload(pair + "/attachments", "big.bin", Buffer.alloc(ATTACHMENT_MAX_BYTES + 1))).statusCode).toBe(413);
}, 60000);

it("asks for conditional fields only while their option is chosen", async () => {
  const admin = await (await fixture())("admin");
  const { call, pair } = admin;
  const config = legacyConfiguration();
  config.fields.push(customField("severity", "select"), customField("cause", "text"));
  const form = formWith("severity", "cause");
  const settings = (id: string) => form.fields.find((item) => item.fieldId === id)!;
  settings("severity").options = ["low", "medium", "high"];
  settings("cause").required = true;
  form.conditions = [{ id: "severe", fieldId: "severity", options: ["medium", "high"], layout: [form.layout.pop()!] }];
  config.forms = [form];
  await publish(admin, config);
  const create = (values: Record<string, string>) =>
    call("POST", pair + "/tasks", { title: "Task", description: "Summary", values });

  const low = await create({ severity: "low", cause: "Not asked" });
  expect(low.statusCode).toBe(201);
  expect(low.json().configured.values).toEqual({ severity: "low", cause: null });
  for (const severity of ["medium", "high"])
    expect((await create({ severity })).json().error.fields).toEqual({ cause: "REQUIRED_FIELD" });

  const values = "/tasks/" + low.json().id + "/configured-values";
  expect((await call("PATCH", values, { severity: "high" }, 1)).statusCode).toBe(422);
  const raised = await call("PATCH", values, { severity: "high", cause: "Load" }, 1);
  expect(raised.statusCode).toBe(200);
  // Hiding a field keeps its value, so it returns together with the field.
  const lowered = await call("PATCH", values, { severity: "low", cause: null }, raised.json().version);
  expect(lowered.statusCode).toBe(200);
  expect(lowered.json().configured.values.cause).toBe("Load");
}, 60000);

it("stores built-in fields on the task itself", async () => {
  const login = await fixture();
  const admin = await login("admin"), member = await login("minh");
  const { call, pair, project } = admin;
  const config = legacyConfiguration();
  const form = formWith(PRIORITY_FIELD_ID, ASSIGNEE_FIELD_ID, DUE_DATE_FIELD_ID);
  const dueDate = form.fields.find((item) => item.fieldId === DUE_DATE_FIELD_ID)!;
  dueDate.required = true;
  form.conditions = [{ id: "urgent", fieldId: PRIORITY_FIELD_ID, options: ["HIGHEST"], layout: [form.layout.pop()!] }];
  config.forms = [form];
  await publish(admin, config);
  const create = (values: Record<string, unknown>) =>
    call("POST", pair + "/tasks", { title: "Task", description: "Summary", values });
  const assignee = member.profile.user.id;

  const plain = await create({});
  expect(plain.json()).toMatchObject({ priority: "MEDIUM", assigneeId: null, dueDate: null });
  expect((await create({ [PRIORITY_FIELD_ID]: "HIGHEST" })).json().error.fields)
    .toEqual({ [DUE_DATE_FIELD_ID]: "REQUIRED_FIELD" });
  expect((await create({ [PRIORITY_FIELD_ID]: "Urgent" })).statusCode).toBe(422);
  expect((await create({ [ASSIGNEE_FIELD_ID]: crypto.randomUUID() })).statusCode).toBe(422);
  const urgent = await create({
    [PRIORITY_FIELD_ID]: "HIGHEST", [ASSIGNEE_FIELD_ID]: assignee, [DUE_DATE_FIELD_ID]: "2027-01-05",
  });
  expect(urgent.statusCode).toBe(201);
  expect(urgent.json()).toMatchObject({
    priority: "HIGHEST", assigneeId: assignee, dueDate: "2027-01-05", configured: { values: {} },
  });
  // Clients that know nothing about forms keep working.
  const direct = await call("POST", pair + "/tasks", { title: "Task", description: "Summary", priority: "LOW" });
  expect(direct.json().priority).toBe("LOW");

  const path = "/tasks/" + urgent.json().id;
  expect((await call("PATCH", path, { dueDate: null }, 1)).statusCode).toBe(422);
  const changed = await call("PATCH", path, { priority: "HIGH" }, 1);
  expect(changed.json().priority).toBe("HIGH");
  expect((await call("GET", path + "/configuration-history")).json()).toContainEqual(
    expect.objectContaining({ kind: "field", change: { attribute: "Priority", before: "HIGHEST", after: "HIGH" } }),
  );
  const list = async (query: Record<string, string>) =>
    (await call("GET", project + "/tasks?" + new URLSearchParams(query))).json()
      .items.map((item: { priority: string }) => item.priority);
  expect(new Set(await list({ customFieldId: PRIORITY_FIELD_ID, customValue: '"HIGH"' }))).toEqual(new Set(["HIGH"]));
  const ranks = (await list({ sortFieldId: PRIORITY_FIELD_ID, sortDirection: "asc" }))
    .map((value: string) => priority.options.indexOf(value as "HIGH"));
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
}, 60000);
