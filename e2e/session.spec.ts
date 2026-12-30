import { test, expect, type Page } from "@playwright/test";
import type { SessionProfile } from "@colen/shared";

async function signIn(page: Page, name: string) {
  if (!page.url().endsWith("/login")) await page.goto("/login");
  await page.locator('input[name="email"]').fill(name + "@colen.test");
  await page.locator('input[name="password"]').fill("ColenDemo!24");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(
    page.getByRole("heading", { name: "Dự án", exact: true }),
  ).toBeVisible();
}
test("T03 T24 clears private views after permission revocation and account switching", async ({
  page,
  request,
  baseURL,
}) => {
  await signIn(page, "an");
  const profile = (await (
    await page.request.get("/api/v1/auth/me")
  ).json()) as SessionProfile;
  const project = profile.projects.find((p) => p.key === "COL")!;
  await page
    .getByRole("button", { name: "Colen Workspace", exact: true })
    .click();
  await page.locator(".workspace-project-directory").click();
  await page.locator(".task-link").first().click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByLabel("Tiêu đề", { exact: true }).fill("Private draft");
  const headers = { origin: baseURL! };
  const login = await request.post("/api/v1/auth/login", {
    headers,
    data: { email: "admin@colen.test", password: "ColenDemo!24" },
  });
  expect(login.ok()).toBeTruthy();
  const path = "/api/v1/projects/" + project.id + "/members";
  const members = await (await request.get(path)).json();
  const prior = members.find(
    (m: { user: { id: string } }) => m.user.id === profile.user.id,
  );
  const setPermissions = async (version: number, permissions: string[]) => {
    const r = await request.put(path + "/" + profile.user.id + "/permissions", {
      headers: { ...headers, "If-Match": '"' + version + '"' },
      data: { preset: prior.preset, permissions },
    });
    expect(r.status()).toBe(200);
  };
  await setPermissions(prior.version, []);
  try {
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByText("Không có quyền truy cập")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".task-link")).toHaveCount(0);
  } finally {
    await setPermissions(prior.version + 1, prior.permissions);
  }
  await page.getByRole("button", { name: "Tùy chọn tài khoản" }).click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
  await signIn(page, "viewer");
  await page
    .getByRole("button", { name: "Colen Workspace", exact: true })
    .click();
  await page.locator(".workspace-project-directory").click();
  await page.locator(".task-link").first().click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Gửi bình luận" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Sửa", exact: true }),
  ).toHaveCount(0);
  await expect(dialog.getByRole("combobox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tạo công việc" })).toHaveCount(
    0,
  );
  await page.context().clearCookies();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
});

test("T01 T24 preserves the filtered URL across locales and restores focus after a failed drawer request", async ({
  page,
}) => {
  await signIn(page, "minh");
  await page.goto("/projects/COL/list?page=2#filters");
  const first = page.locator(".task-link").first();
  await expect(page.locator(".task-link")).toHaveCount(5);
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).click();
  await page.getByRole("option", { name: "EN" }).click();
  await page.reload();
  await expect(page).toHaveURL(/list\?page=2#filters$/);
  await expect(
    page.getByRole("heading", { name: "List", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".task-link")).toHaveCount(5);
  await page.route(/\/api\/v1\/tasks\/[0-9a-f-]+$/, (route) => route.abort(), {
    times: 1,
  });
  await first.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "Retry" }).click();
  await expect(dialog.getByText("Status history")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();
});
