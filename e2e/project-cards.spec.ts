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
  const teams = card.getByRole("group", { name: "Nhóm", exact: true });
  await expect(teams.getByRole("button")).toHaveCount(
    Math.min(project.teams.length, 3) + Number(project.teams.length > 3),
  );
  for (const team of project.teams.slice(0, 3)) {
    await expect(
      teams.getByRole("button", { name: team.name, exact: true }),
    ).toBeVisible();
  }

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

test("project team badges reveal full names and keep extra teams accessible", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const profile: SessionProfile = await (
    await page.request.get("/api/v1/auth/me")
  ).json();
  const project = profile.projects.find(({ key }) => key === "COL")!;
  const team = project.teams.slice(0, 3).find(({ name }) => name.length > 4)!;
  const card = page.getByRole("article").filter({ hasText: project.name });
  const badge = card.getByRole("button", { name: team.name, exact: true });
  const fullName = badge.getByText(team.name, { exact: true });
  await expect(
    badge.getByText(team.name.slice(0, 4), { exact: true }),
  ).toBeVisible();
  await expect(fullName).toBeHidden();
  await badge.hover();
  await expect(fullName).toBeVisible();
  await card.getByRole("link", { name: project.name }).hover();
  await expect(fullName).toBeHidden();
  await badge.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(fullName).toBeVisible();
  const moreTeams = `${project.teams.length - 3} nhóm khác`;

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
    await phoneCard.getByRole("button", { name: team.name, exact: true }).tap();
    await expect(
      phone
        .getByRole("dialog")
        .getByRole("link", { name: team.name, exact: true }),
    ).toBeVisible();
    await phone.keyboard.press("Escape");
    await phoneCard.getByRole("button", { name: moreTeams, exact: true }).tap();
    for (const extra of project.teams.slice(3)) {
      await expect(
        phone
          .getByRole("dialog")
          .getByRole("link", { name: extra.name, exact: true }),
      ).toBeVisible();
    }
    await expect
      .poll(() => phone.evaluate(() => document.documentElement.scrollWidth))
      .toBe(375);
  } finally {
    await touch.close();
  }
});
