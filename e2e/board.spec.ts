import { test, expect, type Page, type Route } from "@playwright/test";
import { fillSeededAccount } from "./member";
async function board(page: Page, admin = false) {
  await page.goto("/login");
  await page
    .getByRole("button", {
      name: admin ? "Quản trị viên" : "Thành viên",
      exact: true,
    })
    .click({ timeout: 30000 });
  await fillSeededAccount(page);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page
    .getByRole("link", { name: "Colen Workspace", exact: true })
    .click({ timeout: 30000 });
  await page.getByRole("link", { name: "Bảng công việc" }).click();
  await page.waitForURL("**/board");
  const team = page.getByRole("combobox", { name: "Nhóm", exact: true });
  // A person with one team sees its name instead of a list.
  await expect(page.locator(".board-toolbar").or(team).first()).toBeVisible({ timeout: 60000 });
  if ((await team.count()) && (await team.textContent()) !== "Web") {
    await team.click();
    await page.getByRole("option", { name: "Web", exact: true }).click();
  }
  await expect(page.locator(".ticket")).toHaveCount(25, { timeout: 30000 });
}
test("T18 T20 keeps successful parallel drops and dims future sprints", async ({
  page,
}) => {
  // Tall enough to keep every card and lane heading on screen while dragging.
  await page.setViewportSize({ width: 1600, height: 4000 });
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
    const handle = card(n).locator("code");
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
    await expect(card(n)).toHaveAttribute("aria-busy", "true");
  }
  await expect.poll(() => held.length).toBe(3);
  await held[2].continue();
  await expect(card(13)).toHaveAttribute("aria-busy", "false");
  await held[1].fulfill({ status: 500, json: { error: { code: "TEST" } } });
  await expect(lane("TODO").locator('[data-code="COL-12"]')).toHaveCount(1);
  await held[0].continue();
  await expect(card(11)).toHaveAttribute("aria-busy", "false");
  await page.getByRole("link", { name: "Danh sách" }).click();
  for (const n of [11, 12, 13]) {
    const search = page.getByRole("textbox", { name: "Tìm theo mã hoặc tiêu đề" });
    await search.fill("COL-" + n);
    await search.press("Enter");
    await expect(
      page
        .locator("tbody tr")
        .filter({ has: page.getByText("COL-" + n, { exact: true }) }),
    ).toContainText(n === 12 ? "Cần làm" : "Đang làm");
  }
});
test("T24 keeps local scrolling and working task drawers at responsive widths", async ({
  page,
}, info) => {
  await board(page);
  const heading = page.locator("h1");
  await expect(page.locator(".ticket .priority svg")).toHaveCount(25);
  await expect(page.locator(".lane h2").first()).toHaveCSS("font-size", "13px");
  await expect(page.locator(".ticket code").first()).toHaveCSS(
    "font-family",
    /Geist Mono/,
  );
  const loaded = await page.evaluate(async () =>
    Promise.all(
      [400, 500, 600].map(async (weight) => {
        const fonts = await document.fonts.load(
          weight + " 14px Inter",
          "Đã hoàn thành · Nguyễn Thị Ánh",
        );
        return (
          fonts.length > 0 &&
          fonts.every(
            (f) => f.status === "loaded" && f.weight === String(weight),
          )
        );
      }),
    ),
  );
  expect(loaded).toEqual([true, true, true]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const future = page.locator(".ticket.dim").first();
  await page.mouse.move(0, 0);
  await expect(future).toHaveCSS("filter", "brightness(0.9)");
  await future.locator(".task-link").focus();
  await expect(future).toHaveCSS("filter", "none");
  await expect(future).toHaveCSS("transition-duration", "0s");
  for (const width of [
    2560, 1920, 1536, 1535, 1440, 1366, 1280, 1279, 1024, 1023, 820, 768, 767,
    430, 390, 375,
  ]) {
    await page.setViewportSize({ width, height: width < 768 ? 812 : 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width);
    await expect(heading).toHaveCSS("font-size", width < 768 ? "20px" : "24px");
    await expect(page.locator(".workspace-main")).toHaveCSS(
      "padding-left",
      width < 768
        ? "16px"
        : width < 1024
          ? "20px"
          : width < 1536
            ? "24px"
            : "32px",
    );
    if (width === 1920) {
      await expect(page.locator(".lane")).toHaveCount(4);
      await page.locator(".ticket .task-link").first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      const left = await page.getByRole("dialog").boundingBox();
      const board = await page.locator(".board").boundingBox();
      expect(board!.x + board!.width).toBeLessThanOrEqual(left!.x);
      await page.keyboard.press("Escape");
    }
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
  const backlogResponse = page.waitForResponse(
    (response) => response.url().endsWith("/backlog") && response.ok(),
  );
  await page.getByRole("link", { name: "Backlog" }).click();
  const backlog: { code: string }[] = await (await backlogResponse).json();
  const rows = page.locator(".backlog-row");
  await expect(rows).toHaveCount(backlog.length);
  await page.getByRole("searchbox").fill(backlog[0].code);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(backlog[0].code);
  await page.getByRole("link", { name: "Sprint", exact: true }).click();
  const webSprints = page
    .locator(".sprint-card")
    .filter({ has: page.getByText("Web", { exact: true }) });
  await webSprints.getByRole("button", { name: "Kết thúc sprint" }).click();
  await expect(page.getByRole("dialog")).toContainText("sẽ trở về Backlog");
  await page.getByRole("button", { name: "Xác nhận" }).click();
  await expect(
    webSprints.getByRole("button", { name: "Bắt đầu" }).first(),
  ).toBeEnabled();
  await page.getByRole("link", { name: "Báo cáo" }).click();
  await expect(
    page.getByRole("img", { name: /cuối ngày/ }).locator("svg"),
  ).toBeVisible();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.getByText("Xem số liệu").click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  const original = await page.locator("tbody").innerText();
  const progress = await page.getByRole("progressbar").getAttribute("value");
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).click();
  await page.getByRole("option", { name: "EN" }).click();
  await page.getByRole("switch", { name: "Dark mode" }).click();
  const chart = page.getByRole("img", { name: "Done at end of day" });
  await expect(chart.locator("svg")).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "value",
    progress!,
  );
  expect(await page.locator("tbody").innerText()).toBe(original);
  for (const width of [1920, 1366, 820, 390, 375]) {
    await page.setViewportSize({ width, height: 812 });
    await expect
      .poll(() =>
        chart.evaluate((el) =>
          Math.abs(
            el.clientWidth -
              el.querySelector("svg")!.getBoundingClientRect().width,
          ),
        ),
      )
      .toBeLessThan(2);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
