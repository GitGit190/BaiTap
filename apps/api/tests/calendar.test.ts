import { it, vi, expect } from "vitest";
import type { Sprint, Report, Task } from "@colen/shared";
import { fixture } from "./fixture";
it("T21 T22 freezes a partial day, including a task already done on entry, across the Vietnam midnight boundary", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date("2026-12-01T16:30:00Z"));
    const { pair, call } = await (await fixture())("admin");
    const [sprint] = (await call("GET", pair + "/sprints")).json<Sprint[]>();
    const base = pair + "/sprints/" + sprint.id;
    const report = async () =>
      (await call("GET", base + "/report")).json<Report>();
    const initial = await report();
    let task = (
      await call("POST", pair + "/tasks", { title: "Calendar test" })
    ).json<Task>();
    const update = async (path: string, data: object) => {
      const result = await call(
        "PATCH",
        "/tasks/" + task.id + path,
        data,
        task.version,
      );
      expect(result.statusCode).toBe(200);
      task = result.json<Task>();
    };
    await update("/status", { status: "DONE" });
    vi.setSystemTime(new Date("2026-12-01T16:59:59.999Z"));
    await update("/sprint", { sprintId: sprint.id });
    vi.setSystemTime(new Date("2026-12-01T17:00:00.000Z"));
    await update("/status", { status: "TODO" });
    await update("/status", { status: "DONE" });
    await update("/status", { status: "IN_PROGRESS" });
    vi.setSystemTime(new Date("2026-12-02T04:00:00Z"));
    expect(
      (await call("POST", base + "/complete", undefined, sprint.version))
        .statusCode,
    ).toBe(200);
    const snapshot = await report();
    expect(snapshot.daily.slice(-2)).toEqual([
      { date: "2026-12-01", done: initial.progress.done + 1 },
      { date: "2026-12-02", done: initial.progress.done },
    ]);
    vi.setSystemTime(new Date("2026-12-03T04:00:00Z"));
    task = (await call("GET", "/tasks/" + task.id)).json<Task>();
    expect(task.sprintId).toBeNull();
    await update("/status", { status: "DONE" });
    expect(await report()).toEqual(snapshot);
  } finally {
    vi.useRealTimers();
  }
}, 30000);
