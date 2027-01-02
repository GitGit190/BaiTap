import { test, expect, devices } from "@playwright/test";
import { fillSeededAccount } from "./member";
test.use({ ...devices["iPhone 13"], browserName: "webkit" });
test("T24 touch status menu and landscape editing on WebKit", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Thành viên", exact: true })
    .tap({ timeout: 30000 });
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).tap();
  await page
    .getByRole("link", { name: "Colen Workspace", exact: true })
    .tap({ timeout: 30000 });
  await page.waitForURL("**/list");
  const navigation = page.getByRole("button", { name: "Điều hướng" });
  await expect(navigation).toHaveAttribute("aria-expanded", "false");
  await navigation.tap();
  await page.getByRole("menuitem", { name: "Bảng công việc" }).tap();
  await page.waitForURL("**/board");
  await expect(page.getByRole("menu")).toHaveCount(0);
  const team = page.getByRole("combobox", { name: "Nhóm", exact: true });
  if ((await team.textContent()) !== "Web") {
    await team.tap();
    await page.getByRole("option", { name: "Web", exact: true }).tap();
  }
  const ticket = page.locator('[data-lane="TODO"] .ticket').first();
  await expect(ticket).toBeVisible({ timeout: 30000 });
  for (const target of [
    ticket.locator(".handle"),
    ticket.locator(".task-link"),
    ticket.getByRole("combobox"),
  ]) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const code = await ticket.getAttribute("data-code");
  await ticket.getByRole("combobox").tap();
  await page.getByRole("option", { name: "Đang làm" }).tap();
  const moved = page.locator(
    '[data-lane="IN_PROGRESS"] [data-code="' + code + '"]',
  );
  await expect(moved).toHaveAttribute("aria-busy", "false", { timeout: 10000 });
  await moved.locator(".task-link").tap();
  await page.getByRole("button", { name: "Sửa", exact: true }).tap();
  const title = page.getByLabel("Tiêu đề", { exact: true });
  await title.fill("Rotation check");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(title).toHaveValue("Rotation check");
  await page.getByRole("button", { name: "Hủy" }).tap();
  await expect(
    page.getByRole("dialog").getByText("Lịch sử trạng thái"),
  ).toBeVisible();
});

test("T24 puts navigation below the logo and account preferences in the top row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Thành viên", exact: true }).tap();
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).tap();
  await page.waitForURL("**/projects");

  const logo = page.getByRole("link", { name: "Colen", exact: true });
  const navigation = page.getByRole("button", { name: "Điều hướng" });
  const account = page.getByRole("button", { name: "Tùy chọn tài khoản" });
  const { user } = await (await page.request.get("/api/v1/auth/me")).json();
  const accountEmail = page.getByText(user.email, { exact: true });
  await expect(navigation).toBeVisible();
  await expect(account).toBeVisible();
  await expect(accountEmail).toBeHidden();
  const logoBox = (await logo.boundingBox())!;
  const accountBox = (await account.boundingBox())!;
  const navigationBox = (await navigation.boundingBox())!;
  expect(accountBox.x).toBeGreaterThan(logoBox.x + logoBox.width);
  expect(accountBox.y).toBeLessThan(logoBox.y + logoBox.height);
  expect(navigationBox.y).toBeGreaterThanOrEqual(logoBox.y + logoBox.height);
  await navigation.focus();
  await navigation.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(navigation).toBeFocused();

  await account.tap();
  const panel = page.getByRole("dialog", { name: "Tùy chọn tài khoản" });
  await expect(panel.getByText(user.email, { exact: true })).toBeVisible();
  const theme = panel.getByRole("switch", { name: "Chế độ tối" });
  await theme.tap();
  await expect(theme).toBeChecked();
  await panel.getByRole("combobox", { name: "Ngôn ngữ" }).tap();
  await page.getByRole("option", { name: "EN", exact: true }).tap();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("dialog", { name: "Account options" }),
  ).toBeVisible();

  await page.setViewportSize({ width: 1024, height: 1180 });
  await expect(
    page.getByRole("navigation", { name: "Navigation" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(accountEmail).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(accountEmail).toBeHidden();
  await page.getByRole("button", { name: "Account options" }).tap();
  await expect(accountEmail).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).tap();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});
