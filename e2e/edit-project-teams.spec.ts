import { expect, test } from "@playwright/test";

test("Admin links a team from project edit and can retry without losing project edits", async ({
  page,
}) => {
  const suffix = Date.now().toString(36).toUpperCase();
  const projectName = `Project team editor ${suffix}`;
  const updatedName = `Updated ${projectName}`;
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.getByRole("button", { name: "Tạo dự án" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên dự án").fill(projectName);
  await dialog.getByLabel("Mã dự án").fill(`TE${suffix}`);
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  const card = page.locator(".project-card").filter({ hasText: projectName });
  await card.getByRole("button", { name: "Sửa", exact: true }).click();
  const name = dialog.getByLabel("Tên dự án");
  await name.fill(updatedName);
  await expect(dialog.getByText("Dự án chưa có nhóm.")).toBeVisible();
  const chooser = dialog.getByRole("combobox", { name: "Nhóm", exact: true });
  await chooser.click();
  await page.getByRole("option", { name: "Web", exact: true }).click();

  const teamEndpoint = "**/api/v1/projects/*/teams";
  await page.route(teamEndpoint, async (route) => {
    if (route.request().method() === "POST")
      await route.fulfill({ status: 503 });
    else await route.continue();
  });
  const attach = dialog.getByRole("button", { name: "Thêm nhóm", exact: true });
  await attach.click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "Không thể xác nhận đã thêm nhóm. Thử lại.",
  );
  await expect(name).toHaveValue(updatedName);
  await expect(chooser).toHaveText("Web");
  await expect(card.getByText(projectName, { exact: true })).toBeVisible();

  await page.unroute(teamEndpoint);
  await attach.click();
  await expect(
    dialog
      .getByRole("list", { name: "Nhóm đã gắn" })
      .getByText("Web", { exact: true }),
  ).toBeVisible();
  await expect(name).toHaveValue(updatedName);
  await chooser.click();
  await expect(
    page.getByRole("option", { name: "Web", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await dialog
    .getByRole("button", { name: "Lưu thông tin dự án", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("link", {
      name: updatedName,
      exact: true,
    }),
  ).toBeVisible();
});
