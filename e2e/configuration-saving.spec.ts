import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("shows a Radix spinner and project notifications when saving a type", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Quản trị viên", exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const key = "S" + randomUUID().replaceAll("-", "").slice(0, 7).toUpperCase();
  const project = await page.request.post("/api/v1/projects", {
    headers: { origin: new URL(page.url()).origin },
    data: { key, name: "Spinner test" },
  });
  expect(project.ok()).toBeTruthy();
  await page.goto("/projects/" + key + "/form-and-project-element");
  const types = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Loại công việc" }),
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let writes = 0;
  await page.route("**/configuration/draft", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    writes++;
    if (writes === 1) {
      await gate;
      return route.continue();
    }
    return route.fulfill({ status: 500, json: { error: { code: "INTERNAL_ERROR" } } });
  });
  await types.getByRole("button", { name: "Tên · Task" }).click();
  await types.getByRole("textbox", { name: "Tên", exact: true }).fill("Work");
  await types.getByRole("textbox", { name: "Tên", exact: true }).press("Enter");
  await expect(types.getByRole("status", { name: "Đang lưu…" })).toBeVisible();
  release();
  await expect(page.getByText("Đã lưu cấu hình", { exact: true })).toBeVisible();
  await expect(types.getByRole("status", { name: "Đang lưu…" })).toHaveCount(0);
  await types.getByRole("button", { name: "Tên · Work" }).click();
  await types.getByRole("textbox", { name: "Tên", exact: true }).fill("Work item");
  await types.getByRole("textbox", { name: "Tên", exact: true }).press("Enter");
  await expect(page.getByText("Không lưu được cấu hình. Hãy kiểm tra dữ liệu hoặc thử lại.")).toBeVisible();
});
