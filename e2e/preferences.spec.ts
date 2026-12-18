import { expect, test } from "@playwright/test";
test("T01 keeps locale and theme on reload through the same URL", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/v1/health")).status()).toBe(200);
  await page.goto("/login?page=2#filters");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await page
    .getByRole("combobox", { name: "Ngôn ngữ" })
    .click({ timeout: 30000 });
  await page.getByRole("option", { name: "EN" }).click();
  await page.getByRole("combobox", { name: "Appearance" }).click();
  await page.getByRole("option", { name: "Dark" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page).toHaveURL(/page=2#filters$/);
});
test("T02 signs in, restores membership and logs out", async ({ page }) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Thành viên", exact: true })
    .click({ timeout: 30000 });
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByText("Colen Workspace").first()).toBeVisible({
    timeout: 25000,
  });
  await page.reload();
  await expect(page.getByText("Minh Nguyen").first()).toBeVisible();
  await page.getByRole("button", { name: "Tùy chọn tài khoản" }).click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
});
