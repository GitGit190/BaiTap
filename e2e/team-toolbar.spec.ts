import { expect, test, type Page } from "@playwright/test";
import type { SessionProfile } from "@colen/shared";

async function expectToolbar(
  page: Page,
  teamLabel: string,
  createLabel?: string,
) {
  const navigator = page.locator(".project-navigator");
  const team = page.getByRole("combobox", { name: teamLabel, exact: true });
  await expect(team).toBeVisible();
  await expect(
    page.locator(".team-toolbar").getByRole("combobox", {
      name: teamLabel,
      exact: true,
    }),
  ).toBeVisible();
  const navigatorBox = (await navigator.boundingBox())!;
  const teamBox = (await team.boundingBox())!;
  expect(teamBox.y).toBeGreaterThanOrEqual(
    navigatorBox.y + navigatorBox.height,
  );
  expect(Math.abs(teamBox.x - navigatorBox.x)).toBeLessThan(2);
  if (createLabel) {
    const create = page.getByRole("button", { name: createLabel, exact: true });
    await expect(create).toBeVisible();
    const createBox = (await create.boundingBox())!;
    expect(createBox.x).toBeGreaterThanOrEqual(teamBox.x + teamBox.width);
    expect(
      Math.abs(createBox.y + createBox.height - teamBox.y - teamBox.height),
    ).toBeLessThan(2);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
}

for (const sections of [["board"], ["backlog", "sprints", "reports"]])
  test(`places team selection below the navigation and beside creation actions on ${sections.join(", ")}`, async ({
    page,
    context,
  }) => {
    test.setTimeout(150_000);
    await page.goto("/login");
    await page
      .getByRole("button", { name: "Quản trị viên", exact: true })
      .click();
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(/\/projects$/);
    const profile: SessionProfile = await (
      await page.request.get("/api/v1/auth/me")
    ).json();
    const project = profile.projects.find((p) => p.key === "COL")!;
    const team = project.teams.find((p) => p.name === "Web")!;
    const root = `/projects/${project.key}`;

    for (const locale of ["vi", "en"]) {
      await context.addCookies([
        {
          name: "colen_locale",
          value: locale,
          url: new URL(page.url()).origin,
        },
      ]);
      const teamLabel = locale === "vi" ? "Nhóm" : "Team";
      const taskLabel = locale === "vi" ? "Tạo công việc" : "Create task";
      const sprintLabel = locale === "vi" ? "Tạo sprint" : "Create sprint";

      await page.goto(`${root}/teams/choose/board`);
      await expectToolbar(page, teamLabel);
      await page
        .getByRole("combobox", { name: teamLabel, exact: true })
        .click();
      await page.getByRole("option", { name: team.name, exact: true }).click();
      await expect(page).toHaveURL(`${root}/teams/${team.teamId}/board`);

      for (const [path, action] of [
        [`${root}/teams/${team.teamId}/board`, taskLabel],
        [`${root}/teams/${team.teamId}/backlog`, taskLabel],
        [`${root}/teams/${team.teamId}/sprints`, sprintLabel],
        [`${root}/teams/${team.teamId}/reports`, undefined],
        [`${root}/sprints`, sprintLabel],
      ] as const) {
        if (!sections.includes(path.split("/").at(-1)!)) continue;
        await page.goto(path);
        for (const width of [1440, 375]) {
          await page.setViewportSize({ width, height: 900 });
          await expectToolbar(page, teamLabel, action);
        }
      }
    }
  });
