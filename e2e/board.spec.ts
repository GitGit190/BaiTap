import { test, expect, type Page, type Route } from "@playwright/test";
async function board(page: Page, admin = false) {
  await page.goto("/login");
  await page
    .getByRole("button", {
      name: admin ? "Quản trị viên" : "Thành viên",
      exact: true,
    })
    .click({ timeout: 30000 });
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page
    .locator(".project-card")
    .filter({ hasText: "Colen Workspace" })
    .getByRole("link", { name: "Web", exact: true })
    .click({ timeout: 30000 });
  await expect(page.locator(".ticket")).toHaveCount(25, { timeout: 30000 });
}
test("T18 T20 keeps successful parallel drops and dims future sprints", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 950 });
  await board(page);
  await expect(page.locator('[data-code="COL-17"]')).toContainText(
    "Còn 2 sprint",
  );
  const held: Route[] = [];
  await page.route("**/tasks/*/status", (route) => {
    held.push(route);
  });
  const lane = (status: string) => page.locator('[data-lane="' + status + '"]');
  const card = (n: number) => page.locator('[data-code="COL-' + n + '"]');
  for (const n of [11, 12, 13]) {
    const handle = card(n).locator(".handle");
    await handle.hover();
    const from = (await handle.boundingBox())!;
    const to = (await lane("IN_PROGRESS").locator("h2").boundingBox())!;
    await page.mouse.down();
    await page.mouse.move(from.x + 50, from.y + 12, { steps: 4 });
    await page.mouse.move(to.x + 100, to.y + 70, { steps: 18 });
    await page.mouse.up();
    await expect(
      lane("IN_PROGRESS").locator('[data-code="COL-' + n + '"]'),
    ).toHaveCount(1);
    await expect(card(n).locator(".handle")).toBeDisabled();
  }
  await expect.poll(() => held.length).toBe(3);
  await held[2].continue();
  await expect(card(13)).toHaveAttribute("aria-busy", "false");
  await held[1].fulfill({ status: 500, json: { error: { code: "TEST" } } });
  await expect(lane("TODO").locator('[data-code="COL-12"]')).toHaveCount(1);
  await held[0].continue();
  await expect(card(11)).toHaveAttribute("aria-busy", "false");
  await page.getByRole("link", { name: "Danh sách" }).click();
  await page.getByRole("combobox", { name: "Số dòng mỗi trang" }).click();
  await page.getByRole("option", { name: "50", exact: true }).click();
  for (const n of [11, 12, 13])
    await expect(
      page
        .locator("tbody tr")
        .filter({ has: page.getByText("COL-" + n, { exact: true }) }),
    ).toContainText(n === 12 ? "Cần làm" : "Đang làm");
});
test("T24 keeps local scrolling and working task drawers at responsive widths", async ({
  page,
}, info) => {
  await board(page);
  for (const width of [
    2560, 1920, 1536, 1535, 1440, 1366, 1280, 1279, 1024, 1023, 820, 768, 767,
    430, 390, 375,
  ]) {
    await page.setViewportSize({ width, height: width < 768 ? 812 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width);
    if ([1440, 375].includes(width))
      await page.screenshot({
        path: info.outputPath("board" + width + ".png"),
      });
  }
  await page.locator(".ticket .task-link").first().click();
  await expect(
    page.getByRole("dialog").getByText("Lịch sử trạng thái"),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto(page.url().split("/teams/")[0] + "/list");
  await expect(page.locator(".task-link").first()).toBeVisible();
  await page.getByRole("button", { name: /Bộ lọc/ }).click();
  await expect(
    page.getByRole("dialog").getByRole("combobox", { name: "Sprint" }),
  ).toBeVisible();
});
test("T19 refetches after a stale version and a lost response", async ({
  page,
}) => {
  await board(page);
  const card = page.locator('[data-code="COL-14"]');
  const select = async (label: string) => {
    await card.getByRole("combobox").click();
    await page.getByRole("option", { name: label, exact: true }).click();
  };
  await page.route(
    "**/tasks/*/status",
    async (route) => {
      const result = await route.fetch({ data: { status: "IN_REVIEW" } });
      expect(result.status()).toBe(200);
      await route.continue();
    },
    { times: 1 },
  );
  await select("Đang làm");
  await expect(card.getByRole("combobox")).toHaveText("Chờ duyệt");
  await page.route(
    "**/tasks/*/status",
    async (route) => {
      const result = await route.fetch();
      expect(result.status()).toBe(200);
      await route.abort("failed");
    },
    { times: 1 },
  );
  await select("Đang làm");
  await expect(card).toHaveAttribute("aria-busy", "false");
  await expect(card.getByRole("combobox")).toHaveText("Đang làm");
  await page.reload();
  await expect(card.getByRole("combobox")).toHaveText("Đang làm");
});
test("T16 T23 Admin closes a sprint and reads a frozen chart", async ({
  page,
}) => {
  await board(page, true);
  await page.getByRole("link", { name: "Backlog" }).click();
  await expect(page.locator(".task-link")).toHaveCount(25);
  await page.getByRole("link", { name: "Sprint", exact: true }).click();
  await page.getByRole("button", { name: "Kết thúc sprint" }).click();
  await expect(page.getByRole("dialog")).toContainText("sẽ trở về Backlog");
  await page.getByRole("button", { name: "Xác nhận" }).click();
  await expect(
    page.getByRole("button", { name: "Bắt đầu" }).first(),
  ).toBeEnabled();
  await page.getByRole("link", { name: "Báo cáo" }).click();
  await expect(
    page.getByRole("img", { name: /cuối ngày/ }).locator("svg"),
  ).toBeVisible();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.getByText("Xem số liệu").click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
});
