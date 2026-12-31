import { expect, test } from "@playwright/test";

test("List displays compact identities and scrolls truncated titles on hover", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.getByRole("link", { name: "Colen Workspace" }).click();
  const table = page.locator(".task-list-table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Sprint" })).toHaveCount(
    0,
  );
  const row = table.locator("tbody tr:not([aria-hidden])").first();
  await expect(row.locator(".list-task-icon svg")).toBeVisible();
  await expect(row.locator(".list-identity .entity-avatar")).toBeVisible();
  await expect(row.locator("td").first()).toHaveCSS("font-size", "12px");
  await expect(row.locator(".list-identity .entity-avatar")).toHaveAttribute(
    "width",
    "16",
  );
  const title = row.locator(".list-task-title");
  await title.evaluate((element) => {
    element.style.width = "100px";
  });
  const truncated = title.locator(".overflow-text");
  await expect(truncated).toHaveAttribute("data-overflow", "true");
  await title.hover();
  await expect(truncated.locator("span")).toHaveCSS(
    "animation-name",
    "list-text-scroll",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(truncated.locator("span")).toHaveCSS("animation-name", "none");
});
