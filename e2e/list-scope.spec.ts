import { expect, test } from "@playwright/test";
import type { Page as TaskPage, SessionProfile, TaskCard } from "@colen/shared";
import { fillSeededAccount } from "./member";

for (const admin of [true, false]) {
  test(`List matches all authorized API pages for ${admin ? "Admin" : "Member"}`, async ({
    page,
  }) => {
    await page.goto("/login");
    await page
      .getByRole("button", {
        name: admin ? "Quản trị viên" : "Thành viên",
        exact: true,
      })
      .click();
    await fillSeededAccount(page);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/projects$/);
    const profile: SessionProfile = await (
      await page.request.get("/api/v1/auth/me")
    ).json();
    const project = profile.projects.find((item) => item.teams.length >= 2)!;
    expect(project).toBeDefined();
    const endpoint = `/api/v1/projects/${project.id}/tasks`;
    const tasks: TaskCard[] = [];
    let totalPages = 1;
    for (let current = 1; current <= totalPages; current++) {
      const response = await page.request.get(
        `${endpoint}?page=${current}&pageSize=20`,
      );
      expect(response.ok()).toBeTruthy();
      const data: TaskPage<TaskCard> = await response.json();
      totalPages = data.meta.totalPages;
      tasks.push(...data.items);
    }
    expect(new Set(tasks.map((task) => task.teamId)).size).toBeGreaterThan(1);
    expect(
      tasks.every((task) =>
        project.teams.some((team) => team.id === task.projectTeamId),
      ),
    ).toBeTruthy();
    const requests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === endpoint)
        requests.push(request.url());
    });
    await page.goto(`/projects/${project.key}/list`);
    const seen = new Set<string>();
    await expect
      .poll(
        async () => {
          for (const code of await page
            .locator(".task-link code")
            .allTextContents())
            seen.add(code);
          const viewport = page.locator(".table-wrap");
          if (await viewport.count())
            await viewport.evaluate((element) => {
              element.scrollTop += Math.max(64, element.clientHeight / 2);
            });
          return seen.size;
        },
        { timeout: 45000, intervals: [150] },
      )
      .toBe(tasks.length);
    expect([...seen].sort()).toEqual(tasks.map((task) => task.code).sort());
    expect(requests.length).toBeGreaterThan(0);
    expect(
      requests.every((url) => !new URL(url).searchParams.has("teamId")),
    ).toBeTruthy();
    const team = project.teams[1];
    await page.goto(`/projects/${project.key}/list?teamId=${team.teamId}`);
    await expect(page.locator(".task-link").first()).toBeVisible();
    const filtered = await (
      await page.request.get(`${endpoint}?teamId=${team.teamId}&pageSize=100`)
    ).json();
    expect(
      filtered.items.every((task: TaskCard) => task.teamId === team.teamId),
    ).toBeTruthy();
    const filteredCodes = new Set(
      filtered.items.map((task: TaskCard) => task.code),
    );
    for (const code of await page.locator(".task-link code").allTextContents())
      expect(filteredCodes.has(code)).toBeTruthy();
  });
}
