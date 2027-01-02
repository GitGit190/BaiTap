import { expect, test, type Page } from "@playwright/test";
import type { SessionProfile } from "@colen/shared";
import { fillSeededAccount } from "./member";

async function openProject(page: Page, account: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: account, exact: true }).click();
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const profile = (await (
    await page.request.get("/api/v1/auth/me")
  ).json()) as SessionProfile;
  const project = profile.projects.find((item) => !item.archivedAt)!;
  await page.goto(`/projects/${project.key}/list`);
  await expect(page.locator(".project-heading-selector")).toBeVisible();
  return profile;
}

test("previews and pins the project name selector above the title", async ({
  page,
}) => {
  const profile = await openProject(page, "Quản trị viên");
  const trigger = page.locator(".project-heading-selector");
  const panel = page.locator(".workspace-project-popover");
  const outside = page.locator(".rail");
  await trigger.hover();
  await expect(panel).toBeVisible();
  await outside.hover({ position: { x: 5, y: 5 } });
  await expect(panel).toBeHidden();
  await trigger.click();
  await outside.hover({ position: { x: 5, y: 5 } });
  await expect(panel).toBeVisible();
  const project = profile.projects.find((item) => !item.archivedAt)!;
  await panel.getByRole("searchbox").fill(project.key);
  await expect(
    panel.getByRole("link", { name: project.name, exact: true }),
  ).toBeVisible();
  await outside.click({ position: { x: 5, y: 5 } });
  await expect(panel).toBeHidden();
});

test("shows member projects in the heading selector", async ({ page }) => {
  const profile = await openProject(page, "Thành viên");
  await page.locator(".project-heading-selector").click();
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
