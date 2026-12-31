import { test, expect } from "@playwright/test";

test("administrator opens membership confirmation and selects tasks", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.goto("/admin/users");
  await page.getByRole("searchbox").fill("minh@colen.test");
  await page.getByRole("link", { name: /Minh/ }).click();
  const profile = page.getByRole("dialog");
  const projects = profile
    .getByRole("heading", { name: "Dự án", exact: true })
    .locator("..");
  await projects
    .getByRole("button", { name: "Thao tác thành viên" })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Gỡ khỏi dự án" }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toBeVisible();
  await expect(
    confirmation.getByRole("button", { name: "Giữ người phụ trách hiện tại" }),
  ).toHaveAttribute("aria-pressed", "true");
  await confirmation
    .getByRole("checkbox", {
      name: "Gán công việc chưa hoàn thành cho thành viên mới",
    })
    .click();
  await expect(
    confirmation.getByRole("checkbox", { name: "Chọn tất cả công việc" }),
  ).toBeVisible();
  await confirmation
    .getByRole("checkbox", { name: "Chọn tất cả công việc" })
    .click();
  await expect(confirmation.locator(".react-flow__node-group")).toHaveCount(1);
  await confirmation.getByRole("button", { name: "Hủy", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
});
