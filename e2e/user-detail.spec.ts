import { test, expect } from "@playwright/test";

test("administrator opens a user profile and navigates completion periods", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.goto("/admin/users");
  await page.getByRole("searchbox").fill("minh@colen.test");
  await page.getByRole("link", { name: /Minh/ }).click();
  await expect(page).toHaveURL(/\/admin\/users\/[a-f0-9-]+$/);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveClass(/user-detail-overlay/);
  await expect(page.locator(".user-detail-scrim")).toBeVisible();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Chi tiết người dùng" }),
  ).toBeVisible();
  await expect(
    page.getByText("minh@colen.test", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lịch sử công việc" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Công việc đã hoàn thành" }),
  ).toBeVisible();
  const period = page.getByRole("combobox", { name: "Kỳ báo cáo" });
  await expect(period).toHaveText("Năm");
  await period.click();
  const weekly = page.waitForResponse(
    (response) =>
      response.url().includes("/completion-report?period=week") &&
      response.ok(),
  );
  await page.getByRole("option", { name: "Tuần", exact: true }).click();
  const report = await (await weekly).json();
  expect(report.points).toHaveLength(7);
  const previous = page.waitForResponse(
    (response) =>
      response.url().includes(`date=${report.previous}`) && response.ok(),
  );
  await page
    .getByRole("button", { name: "Trước", exact: true })
    .first()
    .click();
  expect((await (await previous).json()).start).toBe(report.previous);
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText("minh@colen.test", { exact: true }),
  ).toBeVisible();
});
