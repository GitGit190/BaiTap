import { test, expect } from "@playwright/test";

test("administrator opens membership confirmation and selects tasks", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.goto("/admin/users");
  await page.getByRole("searchbox").fill("minh@colen.test");
  await page.getByRole("link", { name: /Minh/ }).click();
  const profile = page.getByRole("dialog");
  const projects = profile
    .getByRole("heading", { name: "Dự án", exact: true })
    .locator("..");
  await projects
    .getByRole("link", { name: /Atlas Customer Portal/ })
    .locator("..")
    .getByRole("button", { name: "Thao tác thành viên" })
    .click();
  const removeProject = page.getByRole("menuitem", { name: "Gỡ khỏi dự án" });
  await removeProject.hover();
  expect(
    await removeProject.evaluate((element) => getComputedStyle(element).cursor),
  ).toBe("pointer");
  expect(
    await removeProject.evaluate(
      (element) => getComputedStyle(element).outlineStyle,
    ),
  ).toBe("none");
  await removeProject.click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toBeVisible();
  await expect(
    confirmation.getByRole("checkbox", {
      name: "Giữ người phụ trách hiện tại",
    }),
  ).toBeChecked();
  await confirmation
    .getByRole("checkbox", {
      name: "Gán công việc chưa hoàn thành cho thành viên mới",
    })
    .click();
  await expect(
    confirmation.getByRole("checkbox", { name: "Chọn tất cả công việc" }),
  ).toBeVisible();
  await confirmation
    .getByRole("checkbox", { name: "Chọn tất cả công việc" })
    .click();
  await expect(confirmation.locator(".react-flow__node-group")).toHaveCount(1);
  await confirmation
    .getByRole("checkbox", { name: "Chọn tất cả công việc" })
    .click();
  const tasks = confirmation.locator(
    ".react-flow__node-task [data-project-team-id]",
  );
  const members = confirmation.locator(
    ".react-flow__node-member [data-project-team-id]",
  );
  const taskPairs = await tasks.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("data-project-team-id")),
  );
  const memberPairs = await members.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("data-project-team-id")),
  );
  const taskLabels = await tasks.allTextContents();
  const taskIndex = taskPairs.findIndex(
    (pair, index) =>
      taskLabels[index].includes("Checkout") && memberPairs.includes(pair),
  );
  expect(taskIndex).toBeGreaterThanOrEqual(0);
  const memberIndex = memberPairs.indexOf(taskPairs[taskIndex]);
  await tasks.nth(taskIndex).locator(".react-flow__handle.source").click();
  await members.nth(memberIndex).locator(".react-flow__handle.target").click();
  await expect(confirmation.locator(".react-flow__edge")).toHaveCount(1);
  const interaction = confirmation.locator(".react-flow__edge-interaction");
  expect(
    await interaction.evaluate((element) => getComputedStyle(element).cursor),
  ).toContain("url(");
  await interaction.dispatchEvent("click");
  await expect(confirmation.locator(".react-flow__edge")).toHaveCount(0);
  await confirmation.getByRole("button", { name: "Hủy", exact: true }).click();
  await expect(confirmation).toHaveCount(0);
});
