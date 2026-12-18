import { expect, it } from "vitest";
import type { Page, TaskCard } from "@colen/shared";
import { fixture } from "./fixture";

it("Lists every authorized project team before pagination without an implicit team filter", async () => {
  const login = await fixture();
  const admin = await login("admin");
  const member = await login("minh");
  for (const actor of [admin, member]) {
    for (const project of actor.profile.projects) {
      const url = "/projects/" + project.id + "/tasks";
      const combined: TaskCard[] = [];
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page++) {
        const response = await actor.call(
          "GET",
          url + "?page=" + page + "&pageSize=7",
        );
        expect(response.statusCode).toBe(200);
        const data = response.json<Page<TaskCard>>();
        combined.push(...data.items);
        totalPages = data.meta.totalPages;
        expect(combined.length).toBeLessThanOrEqual(data.meta.total);
      }
      const filtered: TaskCard[] = [];
      for (const team of project.teams) {
        const response = await actor.call(
          "GET",
          url + "?teamId=" + team.teamId + "&pageSize=100",
        );
        expect(response.statusCode).toBe(200);
        const data = response.json<Page<TaskCard>>();
        expect(data.meta.totalPages).toBeLessThanOrEqual(1);
        expect(data.items.every((task) => task.projectTeamId === team.id)).toBe(
          true,
        );
        filtered.push(...data.items);
      }
      expect(combined.map((task) => task.id).sort()).toEqual(
        filtered.map((task) => task.id).sort(),
      );
    }
  }
  const col = admin.profile.projects.find((project) => project.key === "COL")!;
  const visible = member.profile.projects.find(
    (project) => project.id === col.id,
  )!;
  const hidden = col.teams.find(
    (team) => !visible.teams.some((allowed) => allowed.id === team.id),
  )!;
  expect(hidden).toBeDefined();
  expect(
    (
      await member.call(
        "GET",
        "/projects/" + col.id + "/tasks?teamId=" + hidden.teamId,
      )
    ).statusCode,
  ).toBe(404);
}, 30000);
