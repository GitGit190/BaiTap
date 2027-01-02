import { expect, test, type Page } from "@playwright/test";
import type { SessionProfile } from "@colen/shared";
import { fillSeededAccount } from "./member";

async function signIn(page: Page, account: "Thành viên" | "Quản trị viên") {
  await page.goto("/login");
  await page.getByRole("button", { name: account, exact: true }).click();
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/projects$/, { timeout: 60_000 });
}

async function readProfile(page: Page): Promise<SessionProfile> {
  const response = await page.request.get("/api/v1/auth/me");
  expect(response.ok()).toBeTruthy();
  return response.json();
}

test("remembers the latest project and its team across desktop and mobile navigation", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await signIn(page, "Thành viên");
  const profile = await readProfile(page);
  const first = profile.projects.find(({ key }) => key === "ATLAS")!;
  const second = profile.projects.find(
    ({ key, permissions, archivedAt }) =>
      key !== first.key && permissions.includes("VIEW_TASK") && !archivedAt,
  )!;
  expect(first.teams.length).toBeGreaterThan(1);
  expect(second).toBeDefined();

  const navigation = page.getByRole("navigation", { name: "Điều hướng" });
  await page.getByRole("link", { name: first.name, exact: true }).click();
  const board = navigation.getByRole("link", { name: "Bảng công việc" });
  await expect(board).toHaveAttribute(
    "href",
    `/projects/${first.key}/teams/choose/board`,
  );
  await board.click();
  await expect(page).toHaveURL(/\/teams\/choose\/board$/);
  await page.getByRole("combobox", { name: "Nhóm", exact: true }).click();
  const team = first.teams[1];
  await page.getByRole("option", { name: team.name, exact: true }).click();
  const boardPath = `/projects/${first.key}/teams/${team.teamId}/board`;
  await expect(page).toHaveURL(new RegExp(`${boardPath}$`));
  await navigation.getByRole("link", { name: "Công việc của tôi" }).click();
  await expect(page).toHaveURL(/\/my-tasks$/);
  await page.reload();
  await expect(board).toHaveAttribute("href", boardPath);
  await expect(
    page.getByRole("combobox", { name: "Dự án", exact: true }),
  ).toHaveText("Tất cả");

  await page.goto(`/projects/${second.key}/list`);
  await expect(
    navigation.getByRole("button", { name: second.name }),
  ).toBeVisible();
  await navigation.getByRole("link", { name: "Nhóm của tôi" }).click();
  await expect(page).toHaveURL(/\/my-teams$/);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.getByRole("button", { name: "Điều hướng", exact: true }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByText(second.name, { exact: true })).toBeVisible();
  await expect(menu.getByText(first.name, { exact: true })).toHaveCount(0);
  await expect(
    menu.getByRole("menuitem", { name: "Danh sách" }),
  ).toHaveAttribute("href", `/projects/${second.key}/list`);

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`/projects/${first.key}/list`);
  await expect(board).toHaveAttribute("href", boardPath);
  await page.getByRole("button", { name: "Tùy chọn tài khoản" }).click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, "Quản trị viên");
  await expect(
    navigation.getByRole("link", { name: "Tài khoản" }),
  ).toBeVisible();
  await expect(board).toHaveCount(0);
  await page.goto(`/projects/${second.key}/list`);
  await navigation.getByRole("link", { name: "Tài khoản" }).click();
  await page.reload();
  await expect(
    navigation.getByRole("button", { name: second.name }),
  ).toBeVisible();

  const adminProfile = await readProfile(page);
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        ...adminProfile,
        projects: adminProfile.projects.map((project) =>
          project.id === second.id ? { ...project, teams: [] } : project,
        ),
      },
    }),
  );
  await page.reload();
  await expect(
    navigation.getByRole("link", { name: "Danh sách" }),
  ).toBeVisible();
  await expect(board).toHaveCount(0);
});

test("filters remembered links against the current profile", async ({
  page,
}) => {
  await signIn(page, "Thành viên");
  const profile = await readProfile(page);
  const project = profile.projects.find(({ key }) => key === "ATLAS")!;
  const [oldTeam, ...remainingTeams] = project.teams;
  expect(remainingTeams.length).toBeGreaterThan(0);
  await page.goto(`/projects/${project.key}/teams/${oldTeam.teamId}/board`);
  const navigation = page.getByRole("navigation", { name: "Điều hướng" });
  const board = navigation.getByRole("link", { name: "Bảng công việc" });
  await expect(board).toHaveAttribute("aria-current", "page");
  await navigation.getByRole("link", { name: "Nhóm của tôi" }).click();
  await expect(page).toHaveURL(/\/my-teams$/);

  let projects = profile.projects.map((candidate) =>
    candidate.id === project.id
      ? { ...candidate, teams: remainingTeams }
      : candidate,
  );
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: { ...profile, projects } }),
  );
  await page.reload();
  const teamId =
    remainingTeams.length === 1 ? remainingTeams[0].teamId : "choose";
  await expect(board).toHaveAttribute(
    "href",
    `/projects/${project.key}/teams/${teamId}/board`,
  );

  projects = projects.map((candidate) =>
    candidate.id === project.id
      ? { ...candidate, permissions: ["VIEW_SPRINT"] }
      : candidate,
  );
  await page.reload();
  await expect(
    navigation.getByRole("link", { name: "Sprint", exact: true }),
  ).toBeVisible();
  await expect(board).toHaveCount(0);
  await expect(navigation.getByRole("link", { name: "Báo cáo" })).toHaveCount(
    0,
  );

  const group = navigation.getByRole("button", { name: project.name });
  projects = projects.map((candidate) =>
    candidate.id === project.id
      ? { ...project, archivedAt: new Date().toISOString() }
      : candidate,
  );
  await page.reload();
  await expect(
    navigation.getByRole("link", { name: "Nhóm của tôi" }),
  ).toBeVisible();
  await expect(group).toHaveCount(0);

  projects = projects.filter(({ id }) => id !== project.id);
  await page.goto(`/projects/${project.key}/list`);
  await expect(page.getByText("Không có quyền truy cập")).toBeVisible();
  await expect(group).toHaveCount(0);
});

test("keeps navigation usable when localStorage throws", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage is disabled", "SecurityError");
      },
    });
  });
  await signIn(page, "Thành viên");
  const project = (await readProfile(page)).projects.find(
    ({ key }) => key === "COL",
  )!;
  await page.goto("/projects/COL/list");
  const navigation = page.getByRole("navigation", { name: "Điều hướng" });
  await navigation.getByRole("link", { name: "Nhóm của tôi" }).click();
  await expect(page).toHaveURL(/\/my-teams$/);
  await expect(
    navigation.getByRole("button", { name: project.name }),
  ).toBeVisible();
  await page.reload();
  await expect(
    navigation.getByRole("link", { name: "Nhóm của tôi" }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("button", { name: project.name }),
  ).toHaveCount(0);
});
