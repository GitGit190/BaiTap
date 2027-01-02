import { test, expect, type Page } from "@playwright/test";
import { fillSeededAccount } from "./member";
async function login(page: Page, admin = false) {
  await page.goto("/login");
  await page
    .getByRole("button", {
      name: admin ? "Quản trị viên" : "Thành viên",
      exact: true,
    })
    .click({ timeout: 30000 });
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page
    .getByRole("link", { name: "Colen Workspace" })
    .click({ timeout: 30000 });
  await expect(page.locator(".task-link").first()).toBeVisible({
    timeout: 60000,
  });
}
test("T13 loads more tasks on scroll and restores URL filters", async ({
  page,
}) => {
  await login(page);
  const viewport = page.locator(".table-wrap");
  const next = page.waitForResponse(
    (response) => response.url().includes("page=2") && response.ok(),
  );
  await viewport.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await next;
  await viewport.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect.poll(() => page.locator(".task-link").count()).toBeLessThan(25);
  const search = page.getByRole("textbox", { name: "Tìm theo mã hoặc tiêu đề" });
  await search.fill("COL-1");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=COL-1/);
  await page.goBack();
  await expect(page.locator(".task-link").first()).toBeVisible();
  await page.getByRole("combobox", { name: "Trạng thái" }).click();
  await page.getByRole("option", { name: "Hoàn thành" }).click();
  await expect(page).toHaveURL(/status=DONE/);
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(page.locator(".task-link").first()).toBeVisible();
});
test("T09 T10 creates edits comments and soft deletes", async ({ page }) => {
  await login(page);
  await page.getByRole("button", { name: "Tạo công việc" }).click();
  await page.getByLabel("Tiêu đề", { exact: true }).fill("Regression example");
  await page.getByRole("button", { name: "Lưu" }).click();
  await page.getByText("Regression example").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Tiêu đề", exact: true }).click();
  await dialog
    .getByRole("textbox", { name: "Tiêu đề" })
    .fill("Updated example");
  await dialog.getByRole("heading", { name: "Bình luận" }).click();
  await expect(
    dialog.getByRole("heading", { name: "Updated example" }),
  ).toBeVisible();
  const assignee = dialog.getByRole("combobox", { name: "Người phụ trách" });
  await assignee.click();
  const person = page.getByRole("option").nth(1);
  const name = (await person.innerText()).trim();
  await person.click();
  await expect(assignee).toHaveText(name);
  await dialog.getByRole("textbox", { name: "Bình luận" }).fill("Looks good");
  await dialog.getByRole("button", { name: "Gửi bình luận" }).click();
  await expect(dialog.getByText("Looks good")).toBeVisible();
  const remove = dialog.getByRole("button", {
    name: "Xóa công việc",
    exact: true,
  });
  const confirmation = page.getByRole("alertdialog");
  await remove.click();
  await confirmation.getByRole("button", { name: "Hủy", exact: true }).click();
  await expect(
    dialog.getByRole("heading", { name: "Updated example" }),
  ).toBeVisible();
  await remove.click();
  await confirmation.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Updated example")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Đã xóa" }).click();
  await expect(
    page.getByText("Updated example", { exact: false }),
  ).toBeVisible();
});
