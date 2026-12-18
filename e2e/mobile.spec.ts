import { test, expect, devices } from "@playwright/test";
test.use({ ...devices["iPhone 13"], browserName: "webkit" });
test("T24 touch status menu and landscape editing on WebKit", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Thành viên", exact: true })
    .tap({ timeout: 30000 });
  await page.getByRole("button", { name: "Đăng nhập" }).tap();
  await page
    .getByRole("link", { name: "Colen Workspace", exact: true })
    .tap({ timeout: 30000 });
  await page.getByRole("link", { name: "Bảng công việc" }).tap();
  await page.waitForURL("**/board");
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
