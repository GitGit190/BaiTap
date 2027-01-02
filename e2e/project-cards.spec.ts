import { test, expect } from "@playwright/test";
import type { SessionProfile, TaskCard } from "@colen/shared";
import { fillSeededAccount } from "./member";

test("project cards summarize the signed-in member's tasks by project", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Thành viên", exact: true }).click();
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const [profileResponse, tasksResponse] = await Promise.all([
    page.request.get("/api/v1/auth/me"),
    page.request.get("/api/v1/me/tasks"),
  ]);
  expect(profileResponse.ok()).toBeTruthy();
  expect(tasksResponse.ok()).toBeTruthy();
  const profile: SessionProfile = await profileResponse.json();
  const tasks: TaskCard[] = await tasksResponse.json();
  const project = profile.projects.find(({ key }) => key === "COL")!;
  const pairs = new Set(project.teams.map(({ id }) => id));
  const projectTasks = tasks.filter((task) => pairs.has(task.projectTeamId));
  const card = page.getByRole("article").filter({ hasText: project.name });
  await expect(card.getByText("Công việc được giao cho tôi")).toBeVisible();
  await expect(card.getByText(project.key, { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Nhóm", exact: true }).hover();
  await expect(
    page.getByRole("dialog", { name: "Nhóm" }).getByRole("listitem"),
  ).toHaveText(project.teams.map(({ name }) => name));

  const legend = card.getByRole("group", { name: "Trạng thái", exact: true });
  for (const [status, label] of [
    ["DONE", "Hoàn thành"],
    ["IN_REVIEW", "Chờ duyệt"],
    ["IN_PROGRESS", "Đang làm"],
    ["TODO", "Cần làm"],
  ]) {
    const count = projectTasks.filter((task) => task.status === status).length;
    await expect(
      legend.getByRole("listitem").filter({ hasText: label }).locator("strong"),
    ).toHaveText(String(count));
  }
  await expect(legend.locator("svg")).toBeVisible();
  const inProgress = projectTasks.filter(
    (task) => task.status === "IN_PROGRESS",
  );
  expect(inProgress.length).toBeGreaterThan(0);
  const table = card.getByRole("table");
  await expect(
    table.getByRole("columnheader", { name: "Hạn chót" }),
  ).toBeVisible();
  await expect(table.getByRole("row")).toHaveCount(inProgress.length + 1);
  for (const task of inProgress) {
    await expect(
      table.getByRole("cell", { name: task.title, exact: true }),
    ).toHaveCount(1);
  }

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(legend.locator("svg")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(375);
});

test("the team badge stack opens one list on hover, focus and tap", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const profile: SessionProfile = await (
    await page.request.get("/api/v1/auth/me")
  ).json();
  const project = profile.projects.find(({ key }) => key === "COL")!;
  const names = project.teams.map(({ name }) => name);
  expect(names.length).toBeGreaterThan(3);
  const card = page.getByRole("article").filter({ hasText: project.name });
  const stack = card.getByRole("button", { name: "Nhóm", exact: true });
  const popup = page.getByRole("dialog", { name: "Nhóm", exact: true });
  await expect(stack.locator("span")).toHaveText(
    names.slice(0, 3).map((name) => name.slice(0, 4)),
  );
  await expect(popup).toBeHidden();
  await stack.hover();
  await expect(popup.getByRole("listitem")).toHaveText(names);
  await expect(popup.getByRole("link")).toHaveCount(0);
  await popup.hover();
  await expect(popup).toBeVisible();
  await card.getByRole("link", { name: project.name }).hover();
  await expect(popup).toBeHidden();
  await stack.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(popup.getByRole("listitem")).toHaveText(names);
  await page.keyboard.press("ArrowDown");
  await expect(popup).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  await expect(stack).toBeFocused();

  const touch = await browser.newContext({
    baseURL,
    storageState: await page.context().storageState(),
    hasTouch: true,
    isMobile: true,
    viewport: { width: 375, height: 812 },
  });
  try {
    const phone = await touch.newPage();
    await phone.goto("/projects");
    const phoneCard = phone
      .getByRole("article")
      .filter({ hasText: project.name });
    const phoneStack = phoneCard.getByRole("button", {
      name: "Nhóm",
      exact: true,
    });
    const phonePopup = phone.getByRole("dialog", { name: "Nhóm", exact: true });
    await phoneStack.tap();
    await expect(phonePopup.getByRole("listitem")).toHaveText(names);
    await phoneStack.tap();
    await expect(phonePopup).toBeHidden();
    await expect
      .poll(() => phone.evaluate(() => document.documentElement.scrollWidth))
      .toBe(375);
  } finally {
    await touch.close();
  }
});
