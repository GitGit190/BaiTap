import { expect, test } from "@playwright/test";
import { newFormField, newTaskForm, type SessionProfile, type TaskConfiguration } from "@colen/shared";

test("changes field type from its icon and disables deletion for used fields", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/login");
  await page.getByRole("button", { name: "Quản trị viên", exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const profile: SessionProfile = await (await page.request.get("/api/v1/auth/me")).json();
  const headers = { origin: new URL(page.url()).origin };
  const created = await page.request.post("/api/v1/projects", {
    headers, data: { key: "FIELDTEST", name: "Field test" },
  });
  expect(created.ok()).toBeTruthy();
  const project = await created.json();
  const path = "/api/v1/projects/" + project.id;
  const team = await page.request.post(path + "/teams", {
    headers, data: { teamId: profile.projects[0].teams[0].teamId },
  });
  expect(team.ok()).toBeTruthy();
  const draft = await (await page.request.get(path + "/configuration/draft")).json();
  const config: TaskConfiguration = draft.config;
  config.fields.push(...["used", "unused"].map((id) => ({
    id, name: id, type: "text" as const, options: [], defaultValue: null,
    required: false, readOnly: false, visibleWhen: null, requiredWhen: null,
  })));
  const form = newTaskForm("report", "Report", config.types[0].id);
  form.fields.push(newFormField("used"));
  form.layout.push({ kind: "row", fieldIds: ["used"] });
  config.forms.push(form);
  const saved = await page.request.put(path + "/configuration/draft", {
    headers: { ...headers, "If-Match": '"0"' }, data: config,
  });
  expect(saved.ok()).toBeTruthy();
  const published = await page.request.post(path + "/configuration/publish", {
    headers: { ...headers, "If-Match": '"1"' }, data: {},
  });
  expect(published.ok()).toBeTruthy();
  await page.goto("/projects/FIELDTEST/form-and-project-element");
  const fields = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Trường tùy chỉnh" }),
  });
  await expect(fields.getByRole("button", { name: "Xóa · used" })).toBeDisabled();
  await expect(fields.getByRole("button", { name: "Xóa · unused" })).toBeEnabled();
  await fields.getByRole("button", { name: "Đổi kiểu trường · Văn bản" }).last().click();
  await page.getByRole("button", { name: "Vùng văn bản", exact: true }).click();
  await expect(fields.getByRole("button", { name: "Đổi kiểu trường · Vùng văn bản" })).toBeVisible();
});
