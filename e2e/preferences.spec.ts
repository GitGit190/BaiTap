import { expect, test } from "@playwright/test";
import { fillSeededAccount } from "./member";
test("T01 keeps locale and theme on reload through the same URL", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/v1/health")).status()).toBe(200);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/login?page=2#filters");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(247, 248, 249)",
  );
  await expect(page.locator("body")).toHaveCSS("color", "rgb(61, 16, 0)");
  await expect(page.getByRole("switch", { name: "Chế độ tối" })).toBeChecked({
    checked: false,
  });
  await page
    .getByRole("combobox", { name: "Ngôn ngữ" })
    .click({ timeout: 30000 });
  await page.getByRole("option", { name: "EN" }).click();
  const darkMode = page.getByRole("switch", { name: "Dark mode" });
  await darkMode.focus();
  await darkMode.press("Space");
  await expect(darkMode).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(24, 20, 19)",
  );
  await expect(page.locator("body")).toHaveCSS("color", "rgb(255, 242, 236)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(darkMode).toBeChecked();
  await darkMode.click();
  await page.reload();
  await expect(darkMode).not.toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(247, 248, 249)",
  );
  await expect(page).toHaveURL(/page=2#filters$/);
});
test("T01 follows a saved system theme until the switch is used", async ({
  baseURL,
  context,
  page,
}) => {
  await context.addCookies([
    { name: "colen_theme", value: "system", url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/login");
  const darkMode = page.getByRole("switch", { name: "Chế độ tối" });
  await expect(darkMode).not.toBeChecked();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(darkMode).toBeChecked();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(24, 20, 19)",
  );
  await darkMode.click();
  await expect(darkMode).not.toBeChecked();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
test("T02 signs in, restores membership and logs out", async ({ page }) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Thành viên", exact: true })
    .click({ timeout: 30000 });
  await fillSeededAccount(page);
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
