import { expect, test } from "@playwright/test";
test("T01 keeps locale and theme on reload through the same URL", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/v1/health")).status()).toBe(200);
  await page.goto("/?page=2#filters");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("status")).toContainText("Đã kết nối", {
    timeout: 30000,
  });
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).click();
  await page.getByRole("option", { name: "EN" }).click();
  await page.getByRole("combobox", { name: "Appearance" }).click();
  await page.getByRole("option", { name: "Dark" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page).toHaveURL(/page=2#filters$/);
});
