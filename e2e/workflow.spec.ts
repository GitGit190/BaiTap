import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  newFormField, newTaskForm, type CustomField, type SessionProfile, type TaskConfiguration,
} from "@colen/shared";

const field = (id: string, name: string, type: CustomField["type"]): CustomField => ({
  id, name, type, options: [], defaultValue: null, required: false,
  readOnly: false, visibleWhen: null, requiredWhen: null,
});
async function shot(page: Page, name: string) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
}
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 8 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
}

test("gives each type a workflow and uses it with conditional fields", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/login");
  await page.getByRole("button", { name: "Quản trị viên", exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const profile: SessionProfile = await (await page.request.get("/api/v1/auth/me")).json();
  const teamId = profile.projects[0].teams[0].teamId;
  const headers = { origin: new URL(page.url()).origin };
  const key = "W" + randomUUID().replaceAll("-", "").slice(0, 7).toUpperCase();
  const project = await (await page.request.post("/api/v1/projects", {
    headers, data: { key, name: "Workflow test" },
  })).json();
  const path = "/api/v1/projects/" + project.id;
  await page.request.post(path + "/teams", { headers, data: { teamId } });
  const config: TaskConfiguration =
    (await (await page.request.get(path + "/configuration/draft")).json()).config;
  config.fields.push(
    { ...field("severity", "Severity", "select") }, field("cause", "Cause", "text"), field("points", "Points", "number"),
  );
  const form = newTaskForm("report", "Report", "task");
  for (const id of ["severity", "cause", "points"]) {
    form.fields.push({ ...newFormField(id), options: id === "severity" ? ["Low", "High"] : [] });
    form.layout.push({ kind: "row", fieldIds: [id] });
  }
  config.forms.push(form);
  config.types.push({ ...structuredClone(config.types[0]), id: "bug", name: "Bug", color: "#dc2626", icon: "bug" });
  expect((await page.request.put(path + "/configuration/draft", {
    headers: { ...headers, "If-Match": '"0"' }, data: config,
  })).ok()).toBeTruthy();
  expect((await page.request.post(path + "/configuration/publish", {
    headers: { ...headers, "If-Match": '"1"' }, data: {},
  })).ok()).toBeTruthy();
  const read = async (suffix = "") =>
    (await (await page.request.get(path + "/configuration" + suffix)).json()).config as TaskConfiguration;
  const apply = async () => {
    await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
    await shot(page, "apply");
    await page.getByRole("dialog").getByRole("button", { name: "Áp dụng", exact: true }).click();
    await expect(page.getByText("Cấu hình đang áp dụng", { exact: true })).toBeVisible();
  };

  // A select shows the fields and groups below it for the chosen options.
  await page.goto(`/projects/${key}/form-and-project-element/form?form=report`);
  const center = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const cause = page.getByRole("article", { name: "Cause" });
  await cause.getByRole("checkbox", { name: "Bắt buộc" }).click();
  await expect(cause.getByRole("button", { name: /^Thêm điều kiện/ })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Chọn trường · Cause" }).click();
  await page.getByRole("button", { name: "Nhóm các trường" }).click();
  await page.getByRole("button", { name: "Thêm điều kiện · Severity" }).click();
  const condition = page.getByRole("region", { name: "Điều kiện · Severity" });
  await condition.getByRole("button", { name: "Giá trị của điều kiện · Severity" }).click();
  await page.getByRole("checkbox", { name: "High" }).click();
  await page.keyboard.press("Escape");
  const groupHandle = page.getByRole("button", { name: "Kéo nhóm" });
  await groupHandle.scrollIntoViewIfNeeded();
  await drag(page, await center(groupHandle), await center(condition.getByText("Kéo trường hoặc nhóm vào đây")));
  await page.mouse.up();
  await expect(condition.getByRole("article", { name: "Cause" })).toBeVisible();

  // Priority is a select too, so it takes conditions as well.
  await page.getByRole("button", { name: "Đặt trường · Ưu tiên" }).click();
  await page.getByRole("button", { name: "Thêm điều kiện · Ưu tiên" }).click();
  const urgent = page.getByRole("region", { name: "Điều kiện · Ưu tiên" });
  await urgent.getByRole("button", { name: "Giá trị của điều kiện · Ưu tiên" }).click();
  await page.getByRole("checkbox", { name: "Cao nhất" }).click();
  await shot(page, "condition-options");
  await page.keyboard.press("Escape");
  const dueDate = page.getByRole("button", { name: "Kéo trường · Hạn chót" });
  await urgent.scrollIntoViewIfNeeded();
  await drag(page, await center(dueDate), await center(urgent.getByText("Kéo trường hoặc nhóm vào đây")));
  await page.mouse.up();
  await expect(urgent.getByRole("article", { name: "Hạn chót" })).toBeVisible();
  await shot(page, "conditions");
  await page.getByRole("button", { name: "Xem trước" }).click();
  await expect(page.getByLabel("Cause")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Severity" }).click();
  await page.getByRole("option", { name: "High" }).click();
  await expect(page.getByLabel("Cause *")).toBeVisible();
  await expect(page.getByLabel("Hạn chót")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Ưu tiên" }).click();
  await page.getByRole("option", { name: "Cao nhất" }).click();
  await expect(page.getByLabel("Hạn chót")).toBeVisible();
  await shot(page, "condition-preview");

  // Each type has its own diagram.
  await page.getByRole("link", { name: "Quy trình", exact: true }).click();
  // The first visit compiles the page.
  await expect(page.locator(".react-flow__node")).toHaveCount(4, { timeout: 60_000 });
  await expect(page.locator(".react-flow__edge")).toHaveCount(12);
  await page.waitForTimeout(500);
  await shot(page, "workflow-task");
  await page.getByRole("tab", { name: "Bug" }).click();
  const node = (name: string) => page.locator(".react-flow__node").filter({ hasText: name });
  const inspector = page.locator("aside").filter({ has: page.getByRole("heading") });
  await node("In Review").click();
  await page.waitForTimeout(300);
  await shot(page, "workflow-status");
  await inspector.getByRole("button", { name: "Gỡ khỏi quy trình" }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  await expect(page.locator(".react-flow__edge")).toHaveCount(6);

  // A removed status goes back to the tray and returns by dropping it on the diagram.
  const chip = page.getByRole("button", { name: "Thêm vào sơ đồ · In Review" });
  await chip.dragTo(page.locator(".react-flow__pane"), { targetPosition: { x: 300, y: 330 } });
  await expect(page.locator(".react-flow__node")).toHaveCount(4);
  await expect(page.locator(".react-flow__edge")).toHaveCount(6);

  // Drawing a line between two statuses adds a transition and opens its settings.
  await node("In Progress").hover();
  const start = (await node("In Progress").locator(".react-flow__handle-bottom").boundingBox())!;
  const end = (await node("In Review").locator(".react-flow__handle-top").boundingBox())!;
  await drag(page, { x: start.x + start.width / 2, y: start.y + start.height / 2 },
    { x: end.x + end.width / 2, y: end.y + end.height / 2 });
  await page.mouse.up();
  await expect(page.locator(".react-flow__edge")).toHaveCount(7);
  await expect(inspector.getByRole("heading", { name: "Chuyển tiếp" })).toBeVisible();
  await inspector.getByRole("combobox", { name: "Người thực hiện" }).click();
  await page.getByRole("option", { name: "Quản lý dự án" }).click();
  await inspector.getByRole("checkbox", { name: "Points" }).click();
  await inspector.getByRole("button", { name: "Chỉ cho chuyển khi" }).click();
  await page.waitForTimeout(500);
  await shot(page, "workflow-transition");
  await expect.poll(async () =>
    (await read("/draft")).types[1].workflow.transitions.find((edge) => edge.to === "IN_REVIEW"),
  ).toMatchObject({ from: "IN_PROGRESS", actor: "manager", requiredFieldIds: ["points"] });
  await inspector.getByRole("button", { name: "Xóa · Chỉ cho chuyển khi" }).click();
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await shot(page, "workflow-dark");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await shot(page, "workflow-mobile");
  await page.setViewportSize({ width: 1280, height: 800 });

  // Nothing changes for work items until the draft is applied.
  expect((await read()).types[1].workflow.transitions).toHaveLength(12);
  await apply();
  const applied = await read();
  expect(applied.types[0].workflow.transitions).toHaveLength(12);
  expect(applied.types[1].workflow.transitions).toHaveLength(7);

  const create = async (title: string, data: object) => {
    const response = await page.request.post(`${path}/teams/${teamId}/tasks`, {
      headers, data: { title, description: "Summary", ...data },
    });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  await create("Login fails", { typeId: "bug" });
  await create("Small", { values: { severity: "Low", points: 9 } });
  await create("Large", { values: { severity: "High", cause: "Load", points: 21 } });
  const plain = await create("Plain", { values: { severity: "Low" } });

  // Dragging a card highlights where its own workflow allows it to go.
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/projects/${key}/teams/${teamId}/board`);
  const lane = (id: string) => page.locator(`[data-lane="${id}"]`);
  const card = (title: string) => page.locator("article.ticket").filter({ hasText: title });
  const middle = async (target: ReturnType<typeof card>) => {
    const box = (await target.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 120) };
  };
  await expect(card("Login fails")).toBeVisible();
  await drag(page, await middle(card("Login fails")), await middle(lane("IN_PROGRESS")));
  await expect(lane("IN_PROGRESS")).toHaveAttribute("data-valid", "true");
  await expect(lane("DONE")).toHaveAttribute("data-valid", "true");
  await expect(lane("IN_REVIEW")).toHaveAttribute("data-muted", "true");
  // A full page screenshot resizes the page, which would cancel the drag.
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/board-drag.png" });
  await page.mouse.up();
  // This transition needs nothing, so no form opens.
  await expect(lane("IN_PROGRESS").getByText("Login fails")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card("Login fails")).toHaveAttribute("data-movable", "true");
  await drag(page, await middle(card("Login fails")), await middle(lane("IN_REVIEW")));
  await page.mouse.up();
  const transition = page.getByRole("dialog");
  await transition.getByRole("button", { name: "Chuyển trạng thái" }).click();
  await expect(transition.getByText("Trường này là bắt buộc.")).toBeVisible();
  await transition.getByLabel("Points *").fill("5");
  await transition.getByRole("button", { name: "Chuyển trạng thái" }).click();
  await expect(lane("IN_REVIEW").getByText("Login fails")).toBeVisible();

  // The drawer edits the same form, including its conditions.
  await card("Plain").getByRole("button", { name: "Plain" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("heading", { name: "Report" })).toBeVisible();
  await drawer.getByRole("combobox", { name: "Severity" }).click();
  await page.getByRole("option", { name: "High" }).click();
  await drawer.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(drawer.getByText("Trường này là bắt buộc.")).toBeVisible();
  await drawer.getByLabel("Cause *").fill("Typo");
  await shot(page, "drawer-fields");
  await drawer.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect.poll(async () =>
    (await (await page.request.get("/api/v1/tasks/" + plain.id)).json()).configured.values,
  ).toMatchObject({ severity: "High", cause: "Typo" });

  // Custom fields become columns that sort and filter by their type.
  await page.goto(`/projects/${key}/list`);
  await page.getByRole("button", { name: "Cột", exact: true }).click();
  await page.getByRole("checkbox", { name: "Points" }).click();
  await page.keyboard.press("Escape");
  const titles = page.locator("tbody .list-task-title");
  await page.getByRole("button", { name: "Sắp xếp · Points" }).click();
  await expect(titles).toContainText(["Login fails", "Small", "Large", "Plain"]);
  await page.getByRole("button", { name: "Sắp xếp · Points" }).click();
  await expect(titles).toContainText(["Large", "Small", "Login fails", "Plain"]);
  await page.getByRole("button", { name: "Lọc trường" }).click();
  const filter = page.getByRole("dialog");
  await filter.getByRole("combobox", { name: "Trường" }).click();
  await page.getByRole("option", { name: "Points" }).click();
  await filter.getByRole("combobox", { name: "Phép so sánh" }).click();
  await page.getByRole("option", { name: "Lớn hơn" }).click();
  await filter.getByLabel("Giá trị").fill("8");
  await shot(page, "list");
  await filter.getByRole("button", { name: "Lọc", exact: true }).click();
  await expect(titles).toContainText(["Large", "Small"]);
  await expect(titles).toHaveCount(2);

  // Discarding a draft brings the applied configuration back.
  await page.goto(`/projects/${key}/form-and-project-element/workflow`);
  await node("To Do").click();
  await page.keyboard.press("Escape");
  await node("Done").click();
  await page.keyboard.press("Delete");
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  await page.getByRole("button", { name: "Bỏ bản nháp" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Bỏ bản nháp" }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(4);
  expect(await read()).toEqual(applied);
});
