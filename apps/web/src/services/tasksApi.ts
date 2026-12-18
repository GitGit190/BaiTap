import { baseApi } from "./baseApi";
import { status } from "@colen/shared";
import type {
  TaskCard,
  Task,
  Sprint,
  Report,
  Page,
  Person,
} from "@colen/shared";
import type { RequestOptions } from "@/axios/axios";
import { changes } from "@/features/tasks/changes";
import type { RootState } from "@/store/store";
type Comment = { id: string; author: Person; createdAt: string; body: string };
type Event = { actor: Person; at: string; from: string | null; to: string };
export const tasksApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    list: b.infiniteQuery<Page<TaskCard>, RequestOptions, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: ({ meta }) =>
          meta.page < meta.totalPages ? meta.page + 1 : undefined,
      },
      query: ({ queryArg, pageParam }) => ({
        ...queryArg,
        params: { ...queryArg.params, page: pageParam, pageSize: 20 },
      }),
      providesTags: ["Task"],
    }),
    myTasks: b.query<
      (TaskCard & { assignee: Person | null; canChangeStatus: boolean })[],
      void
    >({
      query: () => ({ url: "/me/tasks" }),
      providesTags: ["Task", "Project", "Member", "Sprint"],
    }),
    projectOverview: b.query<
      { counts: Record<TaskCard["status"], number>; inProgress: TaskCard[] },
      string
    >({
      async queryFn(projectId, _, _extra, send) {
        const url = `/projects/${projectId}/tasks`;
        const counts = { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 };
        const inProgress: TaskCard[] = [];
        const results = await Promise.all(
          status.options.map(async (value) => {
            const pageSize = value === "IN_PROGRESS" ? 100 : 1;
            return {
              value,
              response: await send({
                url,
                params: { status: value, pageSize },
              }),
            };
          }),
        );
        for (const { value, response } of results) {
          if (response.error) return { error: response.error };
          const { items, meta } = response.data as Page<TaskCard>;
          counts[value] = meta.total;
          if (value !== "IN_PROGRESS") continue;
          inProgress.push(...items);
          for (let page = 2; page <= meta.totalPages; page++) {
            const next = await send({
              url,
              params: { status: value, pageSize: meta.pageSize, page },
            });
            if (next.error) return { error: next.error };
            inProgress.push(...(next.data as Page<TaskCard>).items);
          }
        }
        return { data: { counts, inProgress } };
      },
      providesTags: ["Task", "Project", "Member", "Team"],
    }),
    board: b.query<{ tasks: TaskCard[]; sprints?: Sprint[] }, string>({
      query: (url) => ({ url: url + "/board" }),
      providesTags: ["Task", "Sprint"],
    }),
    backlog: b.query<TaskCard[], string>({
      query: (url) => ({ url: url + "/backlog" }),
      providesTags: ["Task"],
    }),
    task: b.query<Task, string>({
      query: (id) => ({ url: "/tasks/" + id }),
      providesTags: ["Task"],
    }),
    comments: b.query<Comment[], string>({
      query: (id) => ({ url: "/tasks/" + id + "/comments" }),
      providesTags: ["Task"],
    }),
    history: b.query<Event[], string>({
      query: (id) => ({ url: "/tasks/" + id + "/history" }),
      providesTags: ["Task"],
    }),
    sprints: b.query<Sprint[], string>({
      query: (url) => ({ url: url + "/sprints" }),
      providesTags: ["Sprint"],
    }),
    projectSprints: b.query<Sprint[], string>({
      query: (url) => ({ url: url + "/sprints" }),
      providesTags: ["Sprint", "Project"],
    }),
    sprintTasks: b.query<
      Page<Pick<TaskCard, "id" | "code" | "status"> | (TaskCard & { assigneeName: string | null })> & { sprint: Sprint },
      { url: string; page: number }
    >({
      query: ({ url, page }) => ({ url: url + "/tasks", params: { page } }),
      providesTags: ["Task", "Sprint", "Member"],
    }),
    report: b.query<Report, string>({
      query: (url) => ({ url: url + "/report" }),
      providesTags: ["Report"],
    }),
    directory: b.query<
      { people: Person[]; sprints: Sprint[] },
      { teams: string[]; showSprints: boolean }
    >({
      async queryFn({ teams, showSprints }, _, _extra, send) {
        const people = new Map<string, Person>(),
          sprints: Sprint[] = [];
        const results = await Promise.all(
          teams.map(async (url) =>
            Promise.all([
              send({ url: url + "/members" }),
              showSprints ? send({ url: url + "/sprints" }) : undefined,
            ]),
          ),
        );
        for (const [members, plans] of results) {
          if (members.error) return { error: members.error };
          if (plans?.error) return { error: plans.error };
          for (const p of members.data as Person[]) people.set(p.id, p);
          if (plans) sprints.push(...(plans.data as Sprint[]));
        }
        return { data: { people: [...people.values()], sprints } };
      },
      providesTags: ["Member", "Sprint"],
    }),
    changeStatus: b.mutation<Task, Pick<TaskCard, "id" | "version" | "status">>(
      {
        query: ({ id, version, status }) => ({
          url: "/tasks/" + id + "/status",
          version,
          method: "PATCH",
          data: { status },
        }),
        async onQueryStarted(
          { id, status },
          { dispatch, requestId, queryFulfilled, getState },
        ) {
          dispatch(changes.actions.begin({ id, status, requestId }));
          try {
            const { data } = await queryFulfilled;
            const state = getState() as RootState;
            function sync(rows: TaskCard[]) {
              const task = rows.find((t) => t.id === id);
              if (task && task.version < data.version)
                Object.assign(task, {
                  status: data.status,
                  version: data.version,
                });
            }
            for (const arg of tasksApi.util.selectCachedArgsForQuery(
              state,
              "board",
            ))
              dispatch(
                tasksApi.util.updateQueryData("board", arg, (d) =>
                  sync(d.tasks),
                ),
              );
            for (const arg of tasksApi.util.selectCachedArgsForQuery(
              state,
              "list",
            ))
              dispatch(
                tasksApi.util.updateQueryData("list", arg, (d) =>
                  d.pages.forEach((page) => sync(page.items)),
                ),
              );
            for (const arg of tasksApi.util.selectCachedArgsForQuery(
              state,
              "backlog",
            ))
              dispatch(tasksApi.util.updateQueryData("backlog", arg, sync));
            dispatch(tasksApi.util.updateQueryData("myTasks", undefined, sync));
            dispatch(
              tasksApi.util.updateQueryData("task", id, (d) => sync([d])),
            );
          } catch {
            /* The caller shows a localized error. */
          } finally {
            dispatch(changes.actions.finish({ id, requestId }));
            dispatch(
              baseApi.util.invalidateTags([
                "Task",
                "Audit",
                "Report",
                "Session",
              ]),
            );
          }
        },
      },
    ),
  }),
});
