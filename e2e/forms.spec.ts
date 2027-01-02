import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { CustomField, SessionProfile, TaskConfiguration } from "@colen/shared";

const field = (id: string, name: string, type: CustomField["type"]): CustomField => ({
  id, name, type, options: [], defaultValue: null, required: false,
  readOnly: false, visibleWhen: null, requiredWhen: null,
});

test("designs several forms for a type and creates a work item from one", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/login");
  await page.getByRole("button", { name: "Quản trị viên", exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const profile: SessionProfile = await (await page.request.get("/api/v1/auth/me")).json();
  const teamId = profile.projects[0].teams[0].teamId;
  const headers = { origin: new URL(page.url()).origin };
  const key = "F" + randomUUID().replaceAll("-", "").slice(0, 7).toUpperCase();
  const project = await (await page.request.post("/api/v1/projects", {
    headers, data: { key, name: "Form test" },
  })).json();
  const path = "/api/v1/projects/" + project.id;
  await page.request.post(path + "/teams", { headers, data: { teamId } });
  const draft = await (await page.request.get(path + "/configuration/draft")).json();
  const config: TaskConfiguration = draft.config;
  config.fields.push(
    field("steps", "Steps", "textarea"), field("severity", "Severity", "select"),
    field("found", "Found on", "date"), field("files", "Files", "attachment"),
  );
  expect((await page.request.put(path + "/configuration/draft", {
    headers: { ...headers, "If-Match": '"0"' }, data: config,
  })).ok()).toBeTruthy();
  expect((await page.request.post(path + "/configuration/publish", {
    headers: { ...headers, "If-Match": '"1"' }, data: {},
  })).ok()).toBeTruthy();
  const formUrl = `/projects/${key}/form-and-project-element/form`;
  // Edits are saved to the draft until somebody applies it.
  const published = async () =>
    (await (await page.request.get(path + "/configuration/draft")).json()).config as TaskConfiguration;

  // The task type is chosen above the title, and a type accepts more than one form.
  for (const name of ["Quick report", "Bug report"]) {
    await page.goto(formUrl);
    await page.getByRole("button", { name: "Tạo biểu mẫu" }).click();
    const dialog = page.getByRole("dialog");
    const type = await dialog.getByRole("combobox", { name: "Loại công việc" }).boundingBox();
    const title = await dialog.getByLabel("Tiêu đề biểu mẫu").boundingBox();
    expect(type!.y).toBeLessThan(title!.y);
    await dialog.getByLabel("Tiêu đề biểu mẫu").fill(name);
    await dialog.getByRole("button", { name: "Tạo", exact: true }).click();
    await expect(page.getByRole("article", { name: "Tiêu đề", exact: true })).toBeVisible();
    await expect.poll(async () => (await published()).forms.map((form) => form.name)).toContain(name);
  }
  await expect(page.getByRole("article", { name: "Tóm tắt" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Xóa · (Tiêu đề|Tóm tắt)$/ })).toHaveCount(0);
  for (const name of ["Tiêu đề", "Tóm tắt"]) {
    const required = page.getByRole("article", { name, exact: true })
      .getByRole("checkbox", { name: "Bắt buộc" });
    await expect(required).toBeDisabled();
    await expect(required).toBeChecked();
  }

  // Added fields stay outside groups until the admin groups them.
  // A placed field leaves the palette and returns once it is removed from the form.
  for (const name of ["Steps", "Severity", "Found on", "Files"]) {
    const add = page.getByRole("button", { name: "Đặt trường · " + name });
    await add.click();
    await expect(add).toHaveCount(0);
  }
  // Every project starts with these fields.
  for (const name of ["Ưu tiên", "Người phụ trách", "Hạn chót", "Tệp đính kèm"])
    await expect(page.getByRole("button", { name: "Đặt trường · " + name })).toBeVisible();
  await page.getByRole("button", { name: "Xóa · Files" }).click();
  await page.getByRole("button", { name: "Đặt trường · Files" }).click();
  await expect(page.getByRole("article", { name: "Files" })).toBeVisible();
  await expect(page.getByLabel("Tên nhóm")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Chọn trường · Severity" }).click();
  await page.getByRole("checkbox", { name: "Chọn trường · Found on" }).click();
  await page.getByRole("button", { name: "Nhóm các trường" }).click();
  await page.getByRole("textbox", { name: "Tên nhóm" }).fill("Details");

  // Titles, subtitles and the required setting belong to the form.
  const steps = page.getByRole("article", { name: "Steps" });
  await steps.getByRole("textbox", { name: "Tiêu đề trường · Steps" }).fill("How to reproduce");
  await steps.getByRole("textbox", { name: "Phụ đề · Steps" }).fill("One step per line");
  await steps.getByRole("checkbox", { name: "Bắt buộc" }).click();
  const severity = page.getByRole("article", { name: "Severity" });
  await severity.getByRole("textbox", { name: "Phụ đề · Severity" }).click();
  await severity.getByRole("textbox", { name: /^Lựa chọn/ }).fill("Low\nHigh");
  await page.getByRole("heading", { name: "Trường tùy chỉnh" }).click();

  // A title reads as a label until it is clicked, and saves only when it changed.
  const title = severity.getByRole("textbox", { name: "Tiêu đề trường · Severity" });
  await expect(title).toHaveCSS("cursor", "pointer");
  await expect(title).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  let saves = 0;
  page.on("request", (request) => {
    if (request.method() === "PUT") saves++;
  });
  await title.click();
  await expect(title).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(title).toHaveCSS("padding-top", "1px");
  if (process.env.SHOTS) await severity.screenshot({ path: process.env.SHOTS + "/title-edit.png" });
  await page.getByRole("heading", { name: "Trường tùy chỉnh" }).click();
  await page.waitForTimeout(1000);
  expect(saves).toBe(0);
  await title.hover();
  if (process.env.SHOTS) await severity.screenshot({ path: process.env.SHOTS + "/title-hover.png" });

  // A default is prefilled, and only a field with a default can be read only.
  await expect(severity.getByRole("checkbox", { name: "Chỉ đọc" })).toBeDisabled();
  await severity.getByRole("combobox", { name: "Giá trị mặc định · Severity" }).click();
  await page.getByRole("option", { name: "Low" }).click();
  const found = page.getByRole("article", { name: "Found on" });
  await found.getByLabel("Giá trị mặc định · Found on").fill("2027-01-02");
  await page.getByRole("heading", { name: "Trường tùy chỉnh" }).click();
  await found.getByRole("checkbox", { name: "Chỉ đọc" }).click();
  const stepsDefault = async () =>
    (await published()).forms[1].fields.find((item) => item.fieldId === "steps")?.defaultValue;
  await steps.getByRole("textbox", { name: "Giá trị mặc định · Steps" }).click();
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("Steps template");
  await page.getByRole("heading", { name: "Trường tùy chỉnh" }).click();
  await expect.poll(stepsDefault).toBe("**Steps template**");
  if (process.env.SHOTS) await steps.screenshot({ path: process.env.SHOTS + "/default-text.png" });
  await steps.getByRole("button", { name: "Xóa giá trị mặc định · Steps" }).click();
  await expect(steps.getByText("Steps template")).toHaveCount(0);
  await expect.poll(stepsDefault).toBeNull();
  await expect.poll(async () =>
    (await published()).forms[1].fields.find((item) => item.fieldId === "found"),
  ).toMatchObject({ defaultValue: "2027-01-02", readOnly: true });
  await expect.poll(async () => {
    const saved = await published();
    return {
      options: saved.forms[1].fields.find((item) => item.fieldId === "severity")?.options,
      steps: saved.forms[1].fields.find((item) => item.fieldId === "steps"),
      group: saved.forms[1].layout.find((block) => block.kind === "group"),
    };
  }).toMatchObject({
    options: ["Low", "High"],
    steps: { title: "How to reproduce", subtitle: "One step per line", required: true },
    group: { name: "Details", rows: [["severity"], ["found"]] },
  });
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/canvas.png", fullPage: true });

  // The same field starts without options on another form, and its own options stay there.
  await page.getByRole("button", { name: "Biểu mẫu", exact: true }).click();
  await page.getByRole("button", { name: new RegExp((await published()).forms[0].name) }).first().click();
  await page.getByRole("button", { name: "Đặt trường · Severity" }).click();
  const choices = page.getByRole("article", { name: "Severity" }).getByRole("textbox", { name: /^Lựa chọn/ });
  await expect(choices).toHaveValue("");
  await choices.fill("Later");
  await page.getByRole("heading", { name: "Trường tùy chỉnh" }).click();
  await expect.poll(async () => (await published()).forms.map((form) =>
    form.fields.find((item) => item.fieldId === "severity")?.options,
  )).toEqual([["Later"], ["Low", "High"]]);

  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(page.getByText("Đã áp dụng cấu hình", { exact: true })).toBeVisible();

  await page.goto(`/projects/${key}/teams/${teamId}/board`);
  await page.getByRole("button", { name: "Tạo công việc", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Biểu mẫu" }).click();
  await page.getByRole("option", { name: "Bug report" }).click();
  await expect(dialog.getByText("One step per line")).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Severity" })).toHaveText("Low");
  await expect(dialog.getByLabel("Found on", { exact: true })).toHaveValue("2027-01-02");
  await expect(dialog.getByLabel("Found on", { exact: true })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "Tiêu đề *" }).fill("Login fails");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog.getByText("Trường này là bắt buộc.")).toHaveCount(2);
  await dialog.getByRole("textbox", { name: "Tóm tắt *" }).click();
  await page.keyboard.type("Cannot sign in");

  // The text area formats its content with the Atlassian editor.
  const editor = dialog.getByRole("textbox", { name: "How to reproduce *" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("Open the page");
  await expect(editor.locator("strong")).toHaveText("Open the page");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("combobox", { name: "Severity" }).click();
  await page.getByRole("option", { name: "High" }).click();
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "log.txt", mimeType: "text/plain", buffer: Buffer.from("trace"),
  });
  await expect(dialog.getByRole("link", { name: "log.txt" })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/create.png" });
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await page.getByRole("button", { name: "Login fails", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "log.txt" })).toBeVisible();
  const tasks = await (await page.request.get(path + "/tasks")).json();
  const saved = await published();
  expect(tasks.items[0].configured).toMatchObject({
    formId: saved.forms.find((form) => form.name === "Bug report")!.id,
    values: { steps: "**Open the page**", severity: "High", found: "2027-01-02" },
  });

  // The description uses the same editor and saves when focus leaves it.
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("button", { name: "Mô tả", exact: true }).click();
  const description = drawer.getByRole("textbox", { name: "Mô tả", exact: true });
  await expect(description).toBeVisible();
  await description.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await drawer.getByRole("heading", { name: "Bug report" }).click();
  await expect(drawer.getByText("Trường này là bắt buộc.")).toBeVisible();
  await description.click();
  await page.keyboard.type("Details here");
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/drawer.png" });
  await drawer.getByRole("heading", { name: "Bug report" }).click();
  await expect(drawer.locator(".markdown")).toHaveText("Details here");

  // Closing the drawer saves the text as well.
  await drawer.getByRole("button", { name: "Mô tả", exact: true }).click();
  await description.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Saved on close");
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect.poll(async () =>
    (await (await page.request.get("/api/v1/tasks/" + tasks.items[0].id)).json()).description,
  ).toBe("Saved on close");
});
