import { expect, test, type Page } from "@playwright/test";
import type { Team, User } from "@colen/shared";

async function openTeams(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Quản trị viên", exact: true })
    .click();
  const login = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/auth/login"),
  );
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  expect((await login).ok()).toBeTruthy();
  await page.goto("/admin/teams");
}

test("admin manages a late-page team and changes several memberships together", async ({
  page,
}) => {
  await openTeams(page);
  const teamName = "Team directory test";
  const dialog = page.getByRole("dialog");
  const description = "Support process\nEscalation and handover";
  await page.getByRole("button", { name: "Tạo nhóm" }).click();
  await dialog.getByLabel("Tên", { exact: true }).fill(teamName);
  await dialog.getByLabel("Mô tả").fill(description);
  await dialog.getByRole("button", { name: "Lưu" }).click();

  const filter = page.getByRole("combobox", { name: "Nhóm", exact: true });
  await expect(filter).toHaveText("Tất cả");
  await filter.click();
  await page.getByRole("option", { name: teamName, exact: true }).click();
  const card = page.getByRole("article", { name: teamName });
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(card.getByText(/Support process/)).toBeVisible();
  await expect(card.getByRole("button", { name: "Xem tất cả" })).toHaveCount(0);
  const remove = card.getByRole("button", { name: "Gỡ thành viên" });
  await expect(remove).toBeDisabled();
  await remove.focus();
  await expect(page.getByRole("tooltip")).toHaveText(
    "Nhóm chưa có thành viên để gỡ.",
  );
  await page.keyboard.press("Escape");

  await card.getByRole("button", { name: "Sửa nhóm" }).click();
  await expect(dialog.getByLabel("Mô tả")).toHaveValue(description);
  await dialog.getByLabel("Mô tả").fill("Updated handover");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(card.getByText("Updated handover")).toBeVisible();
  await page.reload();
  await expect(filter).toHaveText(teamName);
  await expect(card.getByText("Updated handover")).toBeVisible();

  const users: User[] = await (await page.request.get("/api/v1/users")).json();
  const emails = ["member.041@colen.test", "member.042@colen.test"];
  const people = emails.map((email) =>
    users.find((person) => person.email === email)!,
  );
  const add = card.getByRole("button", { name: "Thêm thành viên" });
  const search = dialog.getByRole("searchbox", {
    name: "Tìm theo tên hoặc email",
  });
  await add.click();
  for (const { email } of people) {
    await search.fill(email.toUpperCase());
    await dialog
      .getByRole("checkbox", { name: new RegExp(email, "i") })
      .check();
  }
  await expect(dialog.getByRole("status")).toHaveText("Đã chọn 2 người");
  await dialog.getByRole("button", { name: "Thêm thành viên" }).click();
  await expect(dialog).toBeHidden();
  await expect(card.getByRole("listitem")).toHaveCount(2);

  await add.click();
  await search.fill(emails[0]);
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Hủy" }).click();
  await card
    .getByRole("button", { name: "Sửa chức danh của " + people[0].displayName })
    .click();
  await dialog.getByLabel("Chức danh").fill("Product Operations");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(
    card.getByText("Product Operations", { exact: true }),
  ).toBeVisible();

  await remove.click();
  await expect(dialog.getByRole("checkbox")).toHaveCount(2);
  for (const { email } of people) {
    await search.fill(email);
    await dialog
      .getByRole("checkbox", { name: new RegExp(email, "i") })
      .check();
  }
  await expect(dialog.getByRole("status")).toHaveText("Đã chọn 2 người");
  await dialog.getByRole("button", { name: "Gỡ thành viên" }).click();
  await expect(card.getByRole("listitem")).toHaveCount(0);
  await card.getByRole("button", { name: "Xóa nhóm" }).click();
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(card).toHaveCount(0);
});

test("team rosters expand independently and virtual rows remeasure on desktop and mobile", async ({
  page,
}) => {
  await openTeams(page);
  const api = "/api/v1";
  const headers = { origin: new URL(page.url()).origin };
  const teams: Team[] = await (await page.request.get(api + "/teams")).json();
  const users: User[] = await (await page.request.get(api + "/users")).json();
  const roster = users.filter((user) => /^member\.00[1-8]@/.test(user.email));
  expect(roster).toHaveLength(8);
  const headings = page.getByRole("article").getByRole("heading", { level: 3 });
  const firstName = await headings.nth(0).innerText();
  const nextName = await headings.nth(1).innerText();
  const first = teams.find(({ name }) => name === firstName)!;
  for (const { id } of roster) {
    const response = await page.request.put(
      `${api}/teams/${first.id}/members/${id}`,
      {
        headers,
        data: { jobTitle: "Contributor" },
      },
    );
    expect(response.ok()).toBeTruthy();
  }
  await page.reload();
  const card = page.getByRole("article", { name: first.name, exact: true });
  const nextCard = page.getByRole("article", { name: nextName, exact: true });
  const visibleMembers = card.getByRole("listitem");
  const expand = card.getByRole("button", { name: "Xem tất cả" });
  const collapse = card.getByRole("button", { name: "Thu gọn" });
  const nextPosition = async () =>
    (await nextCard.boundingBox())!.y - (await card.boundingBox())!.y;

  await expect(visibleMembers).toHaveCount(6);
  const initials = roster[0].displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  const collapsedPosition = await nextPosition();
  await expand.click();
  await expect(
    visibleMembers
      .filter({ hasText: roster[0].displayName })
      .getByText(initials, { exact: true }),
  ).toBeVisible();
  expect(await visibleMembers.count()).toBeGreaterThan(8);
  await expect.poll(nextPosition).toBeGreaterThan(collapsedPosition);
  await collapse.click();
  await expect(visibleMembers).toHaveCount(6);
  await expect.poll(nextPosition).toBe(collapsedPosition);

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(visibleMembers).toHaveCount(3);
  await expand.click();
  await expect(
    card.getByText(roster[7].displayName, { exact: true }),
  ).toBeVisible();
  await collapse.click();
  await nextCard.getByRole("button", { name: "Sửa nhóm" }).click();
  await expect(page.getByRole("dialog", { name: "Sửa nhóm" })).toBeVisible();
});
