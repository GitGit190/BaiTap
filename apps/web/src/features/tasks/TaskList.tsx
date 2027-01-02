import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  useReactTable,
  flexRender,
  getCoreRowModel,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  CaretDownIcon,
  CaretSortIcon,
  CaretUpIcon,
  Cross2Icon,
  MagnifyingGlassIcon,
  MixerHorizontalIcon,
} from "@radix-ui/react-icons";
import { status, type ConfigTaskType, type TaskCard } from "@colen/shared";
import { tasksApi } from "@/services/tasksApi";
import { Choice, Check } from "@/components/ui/Controls";
import { ListAssignee } from "./ListAssignee";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import type { ProjectScope } from "@/layouts/Workspace";
import { useWrite } from "@/hooks/useWrite";
import { Priority } from "./Priority";
import { useAppSelector } from "@/store/hooks";
import { visibleStatus } from "./changes";
import { useDrawer } from "./TaskDrawer";
import "./task-list-columns.css";
import { configurationApi } from "@/services/configurationApi";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
import { CustomListControls } from "@/features/configuration/CustomListControls";
import { fieldName } from "@/features/configuration/builtin-fields";
import { nextSort } from "@/features/configuration/custom-list";
import { TaskTypeIcon } from "@/features/configuration/TaskTypeIcon";
import { OverflowText } from "./OverflowText";
const keys = ["teamId", "assigneeId", "status", "sprintId", "q", "deleted", "statusId", "columns", "customFieldId", "customValue", "customOperator", "sortFieldId", "sortDirection"];

function ListStatusPill({ task }: { task: TaskCard }) {
  const t = useTranslations("tasks");
  const value = useAppSelector((state) => visibleStatus(task, state.changes));
  return task.configurationStatus
    ? <span className="status list-status rounded-full!" style={{ color: task.configurationStatus.color }}><OverflowText text={task.configurationStatus.name} /></span>
    : <span className={`status rounded-full! ${value}`}>{t(value)}</span>;
}

function TaskTitle({
  task: r,
  open,
  type,
}: {
  task: TaskCard;
  open: (id: string) => void;
  type?: ConfigTaskType;
}) {
  const t = useTranslations("tasks");
  const { write } = useWrite();
  return r.deletedAt ? (
    <>
      <span className="list-task-title">
        <span className="list-task-icon" style={{ color: type?.color }}><TaskTypeIcon icon={type?.icon} /></span>
        <code>{r.code}</code><OverflowText text={r.title} />
      </span>{" "}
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
    <button className="task-link list-task-title" onClick={() => open(r.id)}>
      <span className="list-task-icon" style={{ color: type?.color }}><TaskTypeIcon icon={type?.icon} /></span>
      <code>{r.code}</code>
      <OverflowText text={r.title} />
    </button>
  );
}
function SortButton({ label, direction, onClick }: {
  label: string;
  direction?: string;
  onClick: () => void;
}) {
  const t = useTranslations("configuration");
  const Icon = !direction ? CaretSortIcon : direction === "desc" ? CaretDownIcon : CaretUpIcon;
  return (
    <button type="button" className="inline-flex items-center gap-1" title={t("sort")}
      aria-label={t("sort") + " · " + label} onClick={onClick}>
      {label} <Icon aria-hidden />
    </button>
  );
}
export function TaskList(scope: ProjectScope) {
  const { projectApiPath, path, project } = scope;
  const t = useTranslations("tasks"),
    c = useTranslations("common"),
    configurationText = useTranslations("configuration"),
    router = useRouter(),
    params = useSearchParams();
  const [sheet, setSheet] = useState(false);
  const [searchText, setSearchText] = useState(params.get("q") ?? "");
  const { create, open, drawer } = useDrawer(scope);
  const configuration = configurationApi.useConfigurationQuery(projectApiPath);
  const config = configuration.currentData?.config;
  const showSprints = project.permissions.includes("VIEW_SPRINT");
  const query = Object.fromEntries(
    keys.filter((k) => params.get(k)).map((k) => [k, params.get(k)!]),
  );
  useEffect(() => setSearchText(query.q ?? ""), [query.q]);
  function update(key: string, value: string) {
    updateMany({ [key]: value });
  }
  function updateMany(patch: Record<string, string>) {
    const next = new URLSearchParams(query);
    for (const [key, value] of Object.entries(patch)) {
      if (value && value !== "all") next.set(key, value);
      else next.delete(key);
    }
    const key = Object.keys(patch)[0];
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
    teams: groups.map((x) => projectApiPath + "/teams/" + x.teamId),
    showSprints,
  });
  const { people = [], sprints = [] } = directory.currentData ?? {};
  const result = tasksApi.useListInfiniteQuery(
    { url: projectApiPath + "/tasks", params: Object.fromEntries(Object.entries(query).filter(([key]) => key !== "columns")) },
    { refetchOnMountOrArgChange: true },
  );
  const pages = result.currentData?.pages;
  const meta = pages?.[0]?.meta;
  const items = useMemo(
    () => pages?.flatMap((page) => page.items) ?? [],
    [pages],
  );
  const getItemKey = useCallback((index: number) => items[index].id, [items]);
  const viewport = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => 64,
    overscan: 4,
    getItemKey,
  });
  const visible = virtual.getVirtualItems();
  const lastIndex = visible.at(-1)?.index ?? -1;
  const { hasNextPage, isFetching, isError, fetchNextPage } = result;
  useEffect(() => {
    if (lastIndex >= items.length - 3 && hasNextPage && !isFetching && !isError)
      void fetchNextPage();
  }, [
    lastIndex,
    items.length,
    hasNextPage,
    isFetching,
    isError,
    fetchNextPage,
  ]);

  const columns: ColumnDef<TaskCard>[] = [
    {
      id: "title",
      header: t("title"),
    },
    {
      id: "team",
      header: t("team"),
      cell: ({ row }) => {
        const team = groups.find((p) => p.teamId === row.original.teamId);
        return team ? (
          <span className="list-identity">
            <SystemAvatar avatarId={team.avatarId} size={16} />
            <OverflowText text={team.name} />
          </span>
        ) : "—";
      },
    },
    {
      id: "status",
      header: t("status"),
      cell: ({ row }) => <ListStatusPill task={row.original} />,
    },
    {
      id: "assignee",
      header: t("assignee"),
      cell: ({ row }) => (
        <ListAssignee
          profileId={scope.admin ? row.original.assigneeId : undefined}
          name={
            row.original.assignee?.displayName ??
            people.find((person) => person.id === row.original.assigneeId)
              ?.displayName
          }
        />
      ),
    },
    {
      id: "priority",
      header: t("priority"),
      cell: ({ row }) => <Priority value={row.original.priority} />,
    },
    {
      id: "dueDate",
      header: t("dueDate"),
      accessorFn: (r) => r.dueDate ?? "—",
    },
  ];

  for (const field of config?.fields ?? []) {
    if (!(query.columns ?? "").split(",").includes(field.id)) continue;
    columns.push({
      id: "custom_" + field.id, header: fieldName(field, configurationText),
      accessorFn: (task) => {
        const value = task.configured?.values[field.id];
        if (field.type === "userPicker" && typeof value === "string")
          return people.find((person) => person.id === value)?.displayName ?? value;
        if (field.type === "attachment" && Array.isArray(value))
          return configurationText("fileCount", { count: value.length });
        if (field.type === "checkbox") return configurationText(value === true ? "yes" : "no");
        return Array.isArray(value) ? value.join(", ") : value == null ? "—" : String(value);
      },
    });
  }

  const table = useReactTable({
    autoResetPageIndex: false,
    data: items,
    columns,
    getRowId: (task) => task.id,
    getCoreRowModel: getCoreRowModel(),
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
        options={[{ value: "all", label: t("all") }, ...options]}
      />
    );
  }
  const count = [...keys.slice(0, 7), "customFieldId"].filter((k) => query[k]).length;

  const filters = (
    <>
      {pick(
        "teamId",
        "team",
        project.teams.map((p) => ({
          label: p.name,
          value: p.teamId,
          avatarId: p.avatarId,
        })),
      )}
      {config ? pick("statusId", "status", config.statuses.map((s) => ({ value: s.id, label: s.name }))) :
        pick("status", "status", status.options.map((value) => ({ value, label: t(value) })))}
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
      <div className="toolbar task-list-toolbar">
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
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            type="text"
            className={searchText ? "pr-16 pl-4" : "pr-9 pl-4"}
          />
          {searchText && (
            <button
              type="button"
              className="icon-button search-clear"
              aria-label={c("clearSearch")}
              onClick={() => setSearchText("")}
            >
              <Cross2Icon />
            </button>
          )}
          <button
            type="submit"
            className="icon-button"
            aria-label={c("search")}
          >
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
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {config && <CustomListControls key={query.customFieldId + ":" + query.customValue}
            config={config} people={people} query={query} update={updateMany} />}
          {create}
        </div>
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
      {(result.error && !result.isFetchNextPageError) || !meta ? (
        <QueryState query={result} />
      ) : directory.error ? (
        <QueryState query={directory} />
      ) : (
        <>
          {items.length ? (
            <div
              className="panel table-wrap task-list-wrap"
              ref={viewport}
              style={{ maxHeight: "68dvh" }}
            >
              <table className="task-table task-list-table">
                <thead>
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                      {group.headers.map((h) => (
                        <th key={h.id} data-column={h.column.id}
                          aria-sort={"custom_" + query.sortFieldId !== h.column.id ? undefined
                            : query.sortDirection === "desc" ? "descending" : "ascending"}>
                          {h.column.id.startsWith("custom_") ? (
                            <SortButton label={String(h.column.columnDef.header)}
                              direction={"custom_" + query.sortFieldId === h.column.id ? (query.sortDirection ?? "asc") : undefined}
                              onClick={() => updateMany(nextSort(query, h.column.id.slice("custom_".length)))} />
                          ) : flexRender(
                            h.column.columnDef.header,
                            h.getContext(),
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {visible[0]?.start > 0 && (
                    <tr
                      aria-hidden="true"
                      style={{ height: visible[0].start, padding: 0 }}
                    />
                  )}
                  {visible.map((item) => {
                    const row = table.getRowModel().rows[item.index];
                    return (
                      <tr
                        key={row.id}
                        ref={virtual.measureElement}
                        data-index={item.index}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} data-label={cell.column.id.startsWith("custom_") ? String(cell.column.columnDef.header) : t(cell.column.id)}>
                            {cell.column.id === "title" ? (
                              <TaskTitle task={row.original} open={open} type={config?.types.find((type) => type.id === row.original.configured?.typeId)} />
                            ) : cell.column.id === "dueDate" || cell.column.id.startsWith("custom_") ? (
                              <OverflowText text={String(cell.getValue() ?? "—")} />
                            ) : (
                              flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext(),
                              )
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                  <tr
                    aria-hidden="true"
                    style={{
                      height:
                        virtual.getTotalSize() - (visible.at(-1)?.end ?? 0),
                      padding: 0,
                    }}
                  />
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">{count ? t("noMatch") : c("empty")}</p>
          )}
          {result.isFetchNextPageError && (
            <QueryState
              query={{ error: result.error, refetch: result.fetchNextPage }}
            />
          )}
          {result.isFetchingNextPage && (
            <span role="status">{c("loading")}</span>
          )}
          <div className="toolbar pagination">
            <span className="subtle">{t("count", { n: meta.total })}</span>
          </div>
        </>
      )}
      {drawer}
    </>
  );
}
