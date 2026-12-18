import { test, expect } from "@playwright/test";
import type { SessionProfile, TaskCard } from "@colen/shared";

test("project cards summarize the signed-in member's tasks by project", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Thành viên", exact: true }).click();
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
