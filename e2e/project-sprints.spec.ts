import { expect, test } from "@playwright/test";

test("Admin filters project sprints, creates for one team and opens its tasks", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.goto("/projects/COL/sprints");
  const cards = page.locator("article.project-card");
  const web = cards.filter({ has: page.getByText("Web", { exact: true }) });
  const checkout = cards.filter({
    has: page.getByText("Checkout", { exact: true }),
  });
  await expect(web.first()).toBeVisible();
  await expect(checkout.first()).toBeVisible();
  const filter = page.getByRole("combobox", { name: "Nhóm", exact: true });
  await expect(filter).toHaveText("Tất cả");
  await filter.click();
  await page.getByRole("option", { name: "Checkout", exact: true }).click();
  await expect(web).toHaveCount(0);
  await checkout.first().getByRole("link").click();
  await expect(page.locator(".task-table tbody tr").first()).toBeVisible();
  await page.getByRole("link", { name: "Sprint", exact: true }).last().click();
  await expect(filter).toHaveText("Tất cả");
  await page.getByRole("button", { name: "Tạo sprint", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Nhóm" }).click();
  await page.getByRole("option", { name: "Checkout", exact: true }).click();
  const name = "Checkout plan " + Date.now();
  await dialog.getByLabel("Tên sprint").fill(name);
  await dialog.getByLabel("Ngày bắt đầu").fill("2027-01-04");
  await dialog.getByLabel("Ngày kết thúc").fill("2027-01-15");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(checkout.getByRole("link", { name, exact: true })).toBeVisible();
});
