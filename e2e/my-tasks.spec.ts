import { expect, test } from "@playwright/test";
import type { SessionProfile, TaskCard } from "@colen/shared";
import { fillSeededAccount } from "./member";

test("My Tasks filters all assigned tasks by project and team", async ({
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
  const tasks: (TaskCard & { assignee: { id: string; displayName: string } })[] =
    await tasksResponse.json();
  const project = profile.projects.find(({ key }) => key === "COL")!;
  const projectTasks = tasks.filter((task) =>
    project.teams.some((team) => team.id === task.projectTeamId),
  );
  const team = project.teams.find(({ name }) => name === "Web")!;
  const teamTasks = tasks.filter((task) => task.teamId === team.teamId);
  const combined = projectTasks.filter((task) => task.teamId === team.teamId);
  const other = profile.projects.find(
    (candidate) =>
      candidate.permissions.includes("VIEW_TASK") &&
      !candidate.teams.some((pair) => pair.teamId === team.teamId) &&
      tasks.some((task) =>
        candidate.teams.some((pair) => pair.id === task.projectTeamId),
      ),
  )!;
  expect(other).toBeDefined();
  expect(combined.length).toBeGreaterThan(0);
  expect(teamTasks.length).toBeGreaterThan(combined.length);

  await page.goto("/my-tasks");
  const projectFilter = page.getByRole("combobox", { name: "Dự án" });
  const teamFilter = page.getByRole("combobox", { name: "Nhóm" });
  const cards = page.locator(".board article[data-code]");
  async function expectAssignees(expected: typeof tasks) {
    for (const task of expected) {
      const matchingCard = page.locator(
        `.board article[data-code="${task.code}"]`,
      );
      await expect(matchingCard.locator(".avatar")).not.toHaveText("—");
      await expect(
        matchingCard
          .locator(".avatar")
          .locator("xpath=..")
          .locator(".subtle.wrap-anywhere"),
      ).toHaveText(task.assignee.displayName);
    }
  }
  async function expectTasks(expected: TaskCard[]) {
    await expect
      .poll(async () =>
        (
          await cards.evaluateAll((elements) =>
            elements.map((element) => element.getAttribute("data-code")),
          )
        ).sort(),
      )
      .toEqual(expected.map(({ code }) => code).sort());
  }

  await expectTasks(tasks);
  await expectAssignees(tasks);
  await teamFilter.click();
  await page.getByRole("option", { name: team.name, exact: true }).click();
  await expectTasks(teamTasks);
  await projectFilter.click();
  await page.getByRole("option", { name: project.name, exact: true }).click();
  await expect(teamFilter).toHaveText(team.name);
  await expectTasks(combined);
  await projectFilter.click();
  await page.getByRole("option", { name: other.name, exact: true }).click();
  await expect(teamFilter).toHaveText("Tất cả");
  await expectTasks(
    tasks.filter((task) =>
      other.teams.some((pair) => pair.id === task.projectTeamId),
    ),
  );
  await teamFilter.click();
  await expect(
    page.getByRole("option", { name: team.name, exact: true }),
  ).toHaveCount(0);
});
