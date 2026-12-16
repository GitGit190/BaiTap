import { test, expect } from "@playwright/test";
test("T05 Admin creates a project, links a team, selects a user and archives it", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click({ timeout: 30000 });
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page
    .getByRole("button", { name: "Tạo dự án" })
    .click({ timeout: 30000 });
  const dialog = page.getByRole("dialog");
  const choose = async (name: string, label: string) => {
    await page.getByRole("combobox", { name, exact: true }).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  };
  await dialog.getByLabel("Tên dự án").fill("Workspace test");
  await dialog.getByLabel("Mã dự án").fill("UIX");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  const card = page
    .locator(".project-card")
    .filter({ hasText: "Workspace test" });
  await card.getByRole("link", { name: "Quản lý" }).click();
  await choose("Thêm nhóm", "Web");
  await page.getByRole("button", { name: "Thêm nhóm" }).click();
  await expect(
    page.getByText("Thành viên nhóm", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Thành viên", exact: true }).click();
  await page.getByRole("button", { name: "Thêm thành viên" }).click();
  await choose("Tài khoản", "an@colen.test");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("An Tran")).toBeVisible();
  await page.getByRole("link", { name: "Nhóm", exact: true }).click();
  await choose("Tài khoản", "An Tran");
  await page.getByRole("button", { name: "Gán vào nhóm" }).click();
  await expect(page.locator(".panel").getByText(/An Tran/)).toBeVisible();
  await page.getByRole("link", { name: "Nhật ký" }).click();
  await expect(page.getByText(/team.memberAdded/)).toBeVisible();
  await page.getByRole("link", { name: "Dự án", exact: true }).click();
  await card.getByRole("button", { name: "Lưu trữ" }).click();
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(card).toHaveCount(0);
  await choose("Dự án", "Đã lưu trữ");
  await card.getByRole("link", { name: "Workspace test" }).click();
  await expect(page.getByRole("button", { name: "Tạo công việc" })).toHaveCount(
    0,
  );
});
