import { randomUUID } from "node:crypto";
import { z } from "zod";
import { sprintSchema, type Sprint } from "@colen/shared";
import {
  C,
  P,
  S,
  pageFields,
  paginate,
  ensure,
  find,
  type Endpoint,
  type Context,
} from "../../hooks/authorize";
import { assertCanStart, report, complete } from "./reports";
import { card, filterTasks } from "../tasks/tasks.repository";

const input = sprintSchema.pick({
  name: true,
  plannedStart: true,
  plannedEnd: true,
});
const patch = input
  .extend({ position: sprintSchema.shape.position })
  .partial()
  .refine((v) => Object.keys(v).length > 0);
function load(ctx: Context) {
  const pair = ctx.pair("VIEW_SPRINT");
  const sprint = find(
    ctx.db.sprints.find(
      (s) => s.id === ctx.params.sprintId && s.projectTeamId === pair.id,
    ),
  );
  if (ctx.req.method !== "GET") {
    ctx.admin();
    ctx.version(sprint);
  }
  return sprint;
}
export function sprintRoutes(route: Endpoint) {
  route("GET", P + "/sprints", (ctx) => {
    ctx.admin();
    const project = ctx.project(ctx.params.projectId, "VIEW_SPRINT");
    const pairs = new Set(
      ctx.allowed
        .filter((pair) => pair.projectId === project.id)
        .map((pair) => pair.id),
    );
    return ctx.db.sprints
      .filter((sprint) => pairs.has(sprint.projectTeamId))
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  });
  route("GET", S + "/tasks", (ctx) => {
    const pair = ctx.pair("VIEW_TASK", "VIEW_SPRINT");
    const sprint = load(ctx);
    const query = z.strictObject(pageFields).parse(ctx.req.query);
    if (sprint.state === "COMPLETED") {
      const snapshot = find(
        ctx.db.sprintSnapshots.find((item) => item.sprintId === sprint.id),
      );
      return { sprint, ...paginate(snapshot.tasks, query) };
    }
    const page = paginate(
      filterTasks(ctx.db.tasks, [pair], { sprintId: sprint.id }),
      query,
    );
    return {
      sprint,
      meta: page.meta,
      items: page.items.map((task) => ({
        ...card(ctx, task),
        assigneeName:
          ctx.db.users.find((user) => user.id === task.assigneeId)
            ?.displayName ?? null,
      })),
    };
  });
  route("GET", C + "/sprints", (ctx) => {
    const pair = ctx.pair("VIEW_SPRINT");
    return ctx.db.sprints
      .filter((s) => s.projectTeamId === pair.id)
      .sort((a, b) => a.position - b.position);
  });
  route(
    "POST",
    C + "/sprints",
    (ctx) => {
      ctx.admin();
      const pair = ctx.pair(),
        data = input.parse(ctx.req.body);
      ensure(data.plannedEnd >= data.plannedStart, 422, "INVALID_DATES");
      const s: Sprint = {
        ...data,
        projectTeamId: pair.id,
        id: randomUUID(),
        state: "PLANNED",
        position:
          1 +
          Math.max(
            -1,
            ...ctx.db.sprints
              .filter(
                (s) => s.projectTeamId === pair.id && s.state === "PLANNED",
              )
              .map((s) => s.position),
          ),
        startedAt: null,
        completedAt: null,
        version: 1,
      };
      ctx.db.sprints.push(s);
      ctx.audit("sprint.created", s.id, null, s, pair.projectId, pair.id);
      return s;
    },
    201,
  );
  route("PATCH", S, (ctx) => {
    const s = load(ctx);
    ensure(s.state === "PLANNED", 409, "SPRINT_NOT_PLANNED");
    const changes = patch.parse(ctx.req.body),
      before = { ...s };
    ensure(
      (changes.plannedEnd ?? s.plannedEnd) >=
        (changes.plannedStart ?? s.plannedStart),
      422,
      "INVALID_DATES",
    );
    Object.assign(s, changes);
    if (changes.position !== undefined) {
      const rest = ctx.db.sprints
        .filter(
          (x) =>
            x.projectTeamId === s.projectTeamId &&
            x.state === "PLANNED" &&
            x.id !== s.id,
        )
        .sort((a, b) => a.position - b.position);
      rest.splice(changes.position, 0, s);
      rest.forEach((item, index) => {
        if (item.position !== index && item !== s) {
          item.version++;
          ctx.audit(
            "sprint.reordered",
            item.id,
            { position: item.position },
            { position: index },
            ctx.params.projectId,
            s.projectTeamId,
          );
        }
        item.position = index;
      });
    }
    s.version++;
    ctx.audit(
      "sprint.updated",
      s.id,
      before,
      s,
      ctx.params.projectId,
      s.projectTeamId,
    );
    return s;
  });
  route("POST", S + "/start", (ctx) => {
    const s = load(ctx),
      before = { ...s };
    assertCanStart(s, ctx.db.sprints);
    s.state = "ACTIVE";
    s.startedAt = ctx.now;
    s.version++;
    ctx.audit(
      "sprint.started",
      s.id,
      before,
      s,
      ctx.params.projectId,
      s.projectTeamId,
    );
    return s;
  });
  route("POST", S + "/complete", (ctx) => {
    const s = load(ctx),
      before = { ...s };
    const result = complete(ctx, s);
    ctx.audit(
      "sprint.completed",
      s.id,
      before,
      s,
      ctx.params.projectId,
      s.projectTeamId,
    );
    return result;
  });
  route("GET", S + "/report", (ctx) => {
    ctx.pair("VIEW_REPORT", "VIEW_SPRINT");
    return report(ctx.db, load(ctx), ctx.now);
  });
}
