import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  useReactTable,
  flexRender,
  getCoreRowModel,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  MixerHorizontalIcon,
} from "@radix-ui/react-icons";
import { status, type TaskCard } from "@colen/shared";
import { tasksApi } from "@/services/tasksApi";
import { Choice, Check } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import type { ProjectScope } from "@/layouts/Workspace";
import { useWrite } from "@/hooks/useWrite";
import { Status } from "./Status";
import { useDrawer } from "./TaskDrawer";
const keys = [
  "teamId",
  "assigneeId",
  "status",
  "sprintId",
  "q",
  "deleted",
  "page",
  "pageSize",
];
function TaskTitle({
  task: r,
  open,
}: {
  task: TaskCard;
  open: (id: string) => void;
}) {
  const t = useTranslations("tasks");
  const { write } = useWrite();
  return r.deletedAt ? (
    <>
      {r.code} · {r.title}{" "}
      <button
        className="secondary"
        onClick={() =>
          write({
            url: "/tasks/" + r.id + "/restore",
            method: "POST",
            version: r.version,
          })
        }
      >
        {t("restore")}
      </button>
    </>
  ) : (
    <button className="task-link" onClick={() => open(r.id)}>
      <code>{r.code}</code>
      {r.title}
    </button>
  );
}
export function TaskList(scope: ProjectScope) {
  const { base, path, project } = scope;
  const t = useTranslations("tasks"),
    c = useTranslations("common"),
    router = useRouter(),
    params = useSearchParams();
  const [sheet, setSheet] = useState(false);
  const { create, open, drawer } = useDrawer(scope);
  const showSprints = project.permissions.includes("VIEW_SPRINT");
  const query = Object.fromEntries(
    keys.filter((k) => params.get(k)).map((k) => [k, params.get(k)!]),
  );
  function update(key: string, value: string) {
    const next = new URLSearchParams(query);
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    if (key === "teamId") {
      next.delete("assigneeId");
      next.delete("sprintId");
    }
    router.push(path + (next.size ? "?" + next : ""), { scroll: false });
  }
  const groups = project.teams.filter(
    (p) => !query.teamId || query.teamId === p.teamId,
  );
  const directory = tasksApi.useDirectoryQuery({
    teams: groups.map((x) => base + "/teams/" + x.teamId),
    showSprints,
  });
  const { people = [], sprints = [] } = directory.currentData ?? {};
  const result = tasksApi.useListQuery(
    { url: base + "/tasks", params: query },
    { refetchOnMountOrArgChange: true },
  );
  const { items = [], meta } = result.currentData ?? {};
  const columns: ColumnDef<TaskCard>[] = [
    {
      id: "title",
      header: t("title"),
    },
    {
      id: "team",
      header: t("team"),
      accessorFn: (r) => groups.find((p) => p.teamId === r.teamId)?.name,
    },
    {
      id: "status",
      header: t("status"),
      cell: ({ row }) => <Status task={row.original} />,
    },
    {
      id: "assignee",
      header: t("assignee"),
      accessorFn: (r) =>
        people.find((p) => p.id === r.assigneeId)?.displayName ??
        t("unassigned"),
    },
    {
      id: "priority",
      header: t("priority"),
      cell: ({ row }) => (
        <span className={row.original.priority}>
          {t(row.original.priority)}
        </span>
      ),
    },
    {
      id: "dueDate",
      header: t("dueDate"),
      accessorFn: (r) => r.dueDate ?? "—",
    },
  ];
  if (showSprints)
    columns.push({
      id: "sprint",
      header: t("sprint"),
      accessorFn: (r) =>
        r.sprintId
          ? sprints.find((s) => s.id === r.sprintId)?.name
          : t("backlog"),
    });
  // TanStack Table returns a mutable instance. Re-render this component on every query change.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: items,
    columns,
    getRowId: (task) => task.id,
    manualPagination: true,
    rowCount: meta?.total ?? 0,
    getCoreRowModel: getCoreRowModel(),
    state: {
      pagination: {
        pageIndex: (meta?.page ?? 1) - 1,
        pageSize: meta?.pageSize ?? 20,
      },
    },
    onPaginationChange: (f) => {
      const next = typeof f === "function" ? f(table.getState().pagination) : f;
      update("page", String(next.pageIndex + 1));
    },
  });
  function pick(
    key: string,
    label: string,
    options: { value: string; label: string }[],
  ) {
    return (
      <Choice
        label={t(label)}
        value={query[key] || "all"}
        onChange={(v) => update(key, v)}
        options={[{ value: "all", label: t(label) }, ...options]}
      />
    );
  }
  const count = keys.slice(0, 6).filter((k) => query[k]).length;
  const filters = (
    <>
      {pick(
        "teamId",
        "team",
        project.teams.map((p) => ({ label: p.name, value: p.teamId })),
      )}
      {pick(
        "status",
        "status",
        status.options.map((value) => ({ value, label: t(value) })),
      )}
      {pick("assigneeId", "assignee", [
        { value: "unassigned", label: t("unassigned") },
        ...people.map((p) => ({ value: p.id, label: p.displayName })),
      ])}
      {showSprints &&
        pick("sprintId", "sprint", [
          { value: "backlog", label: t("backlog") },
          ...sprints.map((s) => ({
            value: s.id,
            label:
              (groups.length > 1
                ? groups.find((g) => g.id === s.projectTeamId)?.name + " · "
                : "") + s.name,
          })),
        ])}
      {!project.archivedAt && project.permissions.includes("RESTORE_TASK") && (
        <Check
          label={t("deleted")}
          checked={query.deleted === "true"}
          onChange={(v) => update("deleted", v ? "true" : "")}
        />
      )}
      {count > 0 && (
        <button className="secondary" onClick={() => router.push(path)}>
          {t("clear")}
        </button>
      )}
    </>
  );
  return (
    <>
      <div className="toolbar">
        <form
          className="search"
          key={query.q ?? ""}
          onSubmit={(e) => {
            e.preventDefault();
            update("q", String(new FormData(e.currentTarget).get("q")).trim());
          }}
        >
          <input
            aria-label={t("find")}
            name="q"
            placeholder={t("find")}
            defaultValue={query.q}
            type="search"
          />
          <button className="icon-button" aria-label={c("search")}>
            <MagnifyingGlassIcon />
          </button>
        </form>
        <button
          className="secondary filter-toggle"
          onClick={() => setSheet(true)}
        >
          <MixerHorizontalIcon />
          {t("filters")} ({count})
        </button>
        <div className="filters">{filters}</div>
        <div className="ml-auto">{create}</div>
      </div>
      {sheet && (
        <Modal title={t("filters")} close={() => setSheet(false)}>
          <div className="stack">
            {filters}
            <button className="primary" onClick={() => setSheet(false)}>
              {c("close")}
            </button>
          </div>
        </Modal>
      )}
      {result.error || !meta ? (
        <QueryState query={result} />
      ) : directory.error ? (
        <QueryState query={directory} />
      ) : (
        <>
          {items.length ? (
            <div className="panel table-wrap">
              <table className="task-table">
                <thead>
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                      {group.headers.map((h) => (
                        <th key={h.id}>
                          {flexRender(
                            h.column.columnDef.header,
                            h.getContext(),
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row) => (
                    <tr key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} data-label={t(cell.column.id)}>
                          {cell.column.id === "title" ? (
                            <TaskTitle task={row.original} open={open} />
                          ) : (
                            flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">{count ? t("noMatch") : c("empty")}</p>
          )}
          <div className="toolbar pagination">
            <span className="subtle">{t("count", { n: meta.total })}</span>
            <Choice
              label={t("size")}
              value={String(meta.pageSize)}
              options={[10, 20, 50, 100].map((n) => ({
                value: String(n),
                label: String(n),
              }))}
              onChange={(v) => update("pageSize", v)}
            />
            <button
              className="icon-button"
              disabled={!table.getCanPreviousPage()}
              aria-label={t("previous")}
              onClick={() => table.previousPage()}
            >
              <ChevronLeftIcon />
            </button>
            {meta.page} / {Math.max(1, meta.totalPages)}
            <button
              className="icon-button"
              disabled={!table.getCanNextPage()}
              aria-label={t("next")}
              onClick={() => table.nextPage()}
            >
              <ChevronRightIcon />
            </button>
          </div>
        </>
      )}
      {drawer}
    </>
  );
}
