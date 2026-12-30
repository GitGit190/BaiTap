import { expect, test, type Page } from "@playwright/test";
import type { SessionProfile } from "@colen/shared";

async function signIn(page: Page, account: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: account, exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(
    page.getByRole("button", { name: "Colen Workspace", exact: true }),
  ).toBeVisible();
}

test("previews and pins the project selector with admin search", async ({
  page,
}) => {
  await signIn(page, "Quản trị viên");
  const profile = (await (
    await page.request.get("/api/v1/auth/me")
  ).json()) as SessionProfile;
  const trigger = page.getByRole("button", { name: "Colen Workspace", exact: true });
  const panel = page.locator(".workspace-project-popover");
  await trigger.hover();
  await expect(panel).toBeVisible();
  await page
    .getByRole("heading", { name: "Dự án", exact: true })
    .first()
    .hover();
  await expect(panel).toBeHidden();
  await trigger.click();
  await page
    .getByRole("heading", { name: "Dự án", exact: true })
    .first()
    .hover();
  await expect(panel).toBeVisible();
  const project = profile.projects.find((item) => !item.archivedAt)!;
  await panel.getByRole("searchbox").fill(project.key);
  await expect(
    panel.getByRole("link", { name: project.name, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("heading", { name: "Dự án", exact: true })
    .first()
    .click();
  await expect(panel).toBeHidden();
});

test("shows only member projects without admin search", async ({ page }) => {
  await signIn(page, "Thành viên");
  const profile = (await (
    await page.request.get("/api/v1/auth/me")
  ).json()) as SessionProfile;
  await page.getByRole("button", { name: "Colen Workspace", exact: true }).click();
  const panel = page.locator(".workspace-project-popover");
  await expect(panel.getByRole("searchbox")).toHaveCount(0);
  for (const project of profile.projects.slice(0, 40)) {
    await expect(
      panel.getByRole("link", { name: project.name, exact: true }),
    ).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});
