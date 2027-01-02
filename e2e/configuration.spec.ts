import { expect, test } from "@playwright/test";
import { newFormField, newTaskForm, type SessionProfile, type TaskConfiguration } from "@colen/shared";

test("configures a workflow and uses its form on the board", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const profile: SessionProfile = await (
    await page.request.get("/api/v1/auth/me")
  ).json();
  const teamId = profile.projects[0].teams[0].teamId;
  const headers = { origin: new URL(page.url()).origin };
  const created = await page.request.post("/api/v1/projects", {
    headers,
    data: { key: "FLOWTEST", name: "Workflow test" },
  });
  expect(created.ok()).toBeTruthy();
  const project = await created.json();
  const path = "/api/v1/projects/" + project.id;
  expect(
    (
      await page.request.post(path + "/teams", { headers, data: { teamId } })
    ).ok(),
  ).toBeTruthy();
  const draft = await (
    await page.request.get(path + "/configuration/draft")
  ).json();
  const config: TaskConfiguration = draft.config;
  config.fields.push({
    id: "severity",
    name: "Severity",
    type: "text",
    options: [],
    defaultValue: null,
    required: true,
    readOnly: false,
    visibleWhen: null,
    requiredWhen: null,
  });
  const form = newTaskForm("report", "Severity report", config.types[0].id);
  form.fields.push({ ...newFormField("severity"), required: true });
  form.layout.push({ kind: "group", id: "details", name: "Details", rows: [["severity"]] });
  config.forms.push(form);
  config.types.push({
    ...structuredClone(config.types[0]),
    id: "bug",
    name: "Bug",
  });
  config.types[0].workflow.transitions.find(
    (e) => e.from === "TODO" && e.to === "DONE",
  )!.requiredFieldIds = ["severity"];
  const saved = await page.request.put(path + "/configuration/draft", {
    headers: { ...headers, "If-Match": '"0"' },
    data: config,
  });
  expect(saved.ok()).toBeTruthy();
  const published = await page.request.post(path + "/configuration/publish", {
    headers: { ...headers, "If-Match": '"1"' },
    data: {},
  });
  expect(published.ok()).toBeTruthy();
  const existingTask = await page.request.post(
    `${path}/teams/${teamId}/tasks`,
    {
      headers,
      data: {
        title: "Existing configured task", description: "Summary",
        typeId: config.types[0].id,
        values: { severity: "High" },
      },
    },
  );
  expect(existingTask.ok()).toBeTruthy();

  await page.goto("/projects/FLOWTEST/form-and-project-element");
  await expect(
    page.getByRole("heading", { name: "Loại công việc" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Trường tùy chỉnh" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trạng thái" })).toBeVisible();
  const types = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Loại công việc" }) });
  await types.getByRole("button", { name: "Thêm loại công việc" }).click();
  await types
    .getByPlaceholder("Nhập tên loại công việc")
    .fill("Temporary type");
  await types.getByRole("button", { name: "Tạo", exact: true }).click();
  await expect(
    types.getByRole("button", { name: `Xóa · ${config.types[0].name}` }),
  ).toBeDisabled();
  await expect(
    types.getByRole("button", { name: "Xóa · Temporary type" }),
  ).toBeEnabled();
  const fields = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Trường tùy chỉnh" }) });
  await fields.getByRole("button", { name: "Tên · Severity" }).click();
  await expect(
    page
      .locator("[data-sonner-toast]")
      .filter({ hasText: "Biểu mẫu bị ảnh hưởng" }),
  ).toContainText("Severity report");
  await fields
    .getByRole("textbox", { name: "Tên", exact: true })
    .press("Escape");
  await fields.getByRole("button", { name: "Thêm trường tùy chỉnh" }).click();
  await fields.getByPlaceholder("Nhập tên trường").fill("Temporary field");
  await fields.getByRole("button", { name: "Tạo", exact: true }).click();
  await page.getByRole("link", { name: "Quy trình", exact: true }).click();
  await expect(page).toHaveURL(/\/form-and-project-element\/workflow$/);
  await page.getByRole("link", { name: "Thành phần dự án", exact: true }).click();
  await expect(
    types.getByRole("button", { name: "Tên · Temporary type" }),
  ).toBeVisible();
  await expect(
    fields.getByRole("button", { name: "Tên · Temporary field" }),
  ).toBeVisible();
  await types.getByRole("button", { name: "Tên · Temporary type" }).click();
  const nameEditor = types.getByRole("textbox", { name: "Tên", exact: true });
  await nameEditor.fill("Cancelled name");
  await nameEditor.press("Escape");
  await expect(
    types.getByRole("button", { name: "Tên · Temporary type" }),
  ).toBeVisible();
  await expect(
    types.getByRole("link", {
      name: "Chưa thiết lập biểu mẫu · Temporary type",
    }),
  ).toBeVisible();
  await types.getByRole("button", { name: "Đổi biểu tượng" }).last().click();
  await page.getByRole("button", { name: "Lỗi", exact: true }).click();
  await types.getByRole("button", { name: "Đổi màu" }).last().click();
  await page.getByRole("button", { name: "#2563eb", exact: true }).click();
  await expect(
    page
      .locator("[data-sonner-toast]")
      .filter({ hasText: "Tác động của thay đổi" }),
  ).toBeVisible();
  await expect(
    types.getByRole("button", { name: "Tên · Temporary type" }),
  ).toHaveCSS("color", "rgb(37, 99, 235)");
  await fields.getByRole("button", { name: "Xóa · Temporary field" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa", exact: true }).click();
  await types.getByRole("button", { name: "Xóa · Temporary type" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Xóa", exact: true })
    .click();
  await page.getByRole("link", { name: "Quy trình", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(4);
  const node = page.locator(".react-flow__node").first();
  const box = (await node.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 45,
    box.y + box.height / 2 + 45,
    { steps: 10 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => {
      const response = await page.request.get(path + "/configuration/draft");
      return (await response.json()).config.types[0].workflow.positions.TODO;
    })
    .not.toEqual(config.types[0].workflow.positions.TODO);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  await page.goto(`/projects/FLOWTEST/teams/${teamId}/board`);
  await page
    .getByRole("button", { name: "Tạo công việc", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Tiêu đề *" }).fill("Configured task");
  await page.getByRole("textbox", { name: "Tóm tắt *" }).click();
  await page.keyboard.type("Summary");
  await page.getByLabel("Severity *", { exact: true }).fill("High");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(
    page
      .locator("article.ticket")
      .filter({ hasText: "Configured task" })
      .locator(".ticket-type"),
  ).toHaveText("Task");
  await page
    .getByRole("button", { name: "Configured task", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Trạng thái", exact: true }).click();
  await page.getByRole("option", { name: "Done", exact: true }).click();
  await page
    .getByRole("button", { name: "Chuyển trạng thái", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Trạng thái", exact: true }),
  ).toContainText("Done");
  const typeSelector = page.getByRole("combobox", { name: "Loại công việc", exact: true });
  await expect(typeSelector).toContainText("Task");
  await expect(page.getByRole("heading", { name: "Giá trị tùy chỉnh" })).toHaveCount(0);
  await typeSelector.click();
  await page.getByRole("option", { name: "Bug", exact: true }).click();
  await expect(typeSelector).toContainText("Bug");
  await typeSelector.click();
  await page.getByRole("option", { name: "Task", exact: true }).click();
  await expect(typeSelector).toContainText("Task");
});
