import { useVirtualizer } from "@tanstack/react-virtual";
import { QueryState } from "@/components/ui/QueryState";
import {
  useMemo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  PlusIcon,
  Pencil1Icon,
  ArchiveIcon,
  GearIcon,
} from "@radix-ui/react-icons";
import type { Scope } from "@/layouts/Workspace";
import { Editor } from "./Editor";
import { EditProjectTeams } from "./EditProjectTeams";
import { projectsApi } from "@/services/projectsApi";
import { useWrite } from "@/hooks/useWrite";
import { Choice } from "@/components/ui/Controls";
import { tasksApi } from "@/services/tasksApi";
import {
  TEAM_DESCRIPTION_MAX_LENGTH,
  type Project,
  type TaskCard,
} from "@colen/shared";
import {
  AdminProjectTaskOverview,
  ProjectTaskOverview,
} from "./ProjectTaskOverview";
import { ProjectTeamBadges } from "./ProjectTeamBadges";
import { TeamDirectoryCard, TeamDirectoryFilters } from "./TeamDirectory";
import { EntityAvatar } from "@/components/shared/EntityAvatar";
import styles from "./projects.module.css";

type Edit = Omit<ComponentProps<typeof Editor>, "close"> & {
  projectId?: string;
};
export function Projects({ profile, admin }: Scope) {
  const t = useTranslations("projects"),
    c = useTranslations("common"),
    a = useTranslations("auth");
  const [archived, setArchived] = useState(false);
  const visible = profile.projects.filter((p) => !!p.archivedAt === archived);
  const myTasks = tasksApi.useMyTasksQuery(undefined, {
    skip:
      admin ||
      !visible.some((project) => project.permissions.includes("VIEW_TASK")),
    refetchOnMountOrArgChange: true,
  });
  const tasksByPair = useMemo(() => {
    const groups = new Map<string, TaskCard[]>();
    for (const task of myTasks.currentData ?? []) {
      const group = groups.get(task.projectTeamId);
      if (group) group.push(task);
      else groups.set(task.projectTeamId, [task]);
    }
    return groups;
  }, [myTasks.currentData]);
  const [edit, set] = useState<Edit>();
  const editedProject = profile.projects.find(
    (project) => project.id === edit?.projectId,
  );
  const otherKeys = useMemo(
    () =>
      new Set(
        profile.projects
          .filter((candidate) => candidate.id !== edit?.projectId)
          .map((candidate) => candidate.key),
      ),
    [profile.projects, edit?.projectId],
  );
  function form(p?: Scope["project"]) {
    set({
      projectId: p?.id,
      title: p ? c("edit") : t("newProject"),
      saveOnBlur: Boolean(p),
      request: {
        method: p ? "PATCH" : "POST",
        url: "/projects" + (p ? "/" + p.id : ""),
      },
      fields: [
        {
          name: "name",
          value: p?.name,
          label: t("projectName"),
          width: "wide",
          normalize: (value) => value.trim(),
        },
        {
          name: "key",
          label: t("key"),
          value: p?.key,
          width: "compact",
          normalize: (value) => value.trim().toUpperCase(),
          validate: (value) => {
            if (!/^[A-Z][A-Z0-9]*$/.test(value)) return t("invalidProjectKey");
            if (otherKeys.has(value)) return t("keyInUse");
          },
        },
        {
          name: "description",
          label: t("description"),
          value: p?.description ?? "",
          optional: true,
        },
      ],
    });
  }
  const hasArchived = profile.projects.some((p) => p.archivedAt);
  return (
    <>
      <div className="section-heading">
        <div className="row">
          <h1>{t("projects")}</h1>
          <span className="subtle">{visible.length}</span>
        </div>
        {(hasArchived || admin) && (
          <div className="row">
            {hasArchived && (
              <Choice
                label={t("projects")}
                className="filter-choice"
                value={archived ? "archived" : "active"}
                options={["active", "archived"].map((value) => ({
                  value,
                  label: t(value),
                }))}
                onChange={(v) => setArchived(v === "archived")}
              />
            )}
            {admin && (
              <button className="primary" onClick={() => form()}>
                <PlusIcon />
                {t("newProject")}
              </button>
            )}
          </div>
        )}
      </div>
      <div className={`project-grid ${styles.projectGrid}`}>
        {visible.map((p) => {
          const href = "/projects/" + p.key;
          return (
            <ProjectCard
              key={p.id}
              project={p}
              href={href}
              admin={admin}
              overview={
                p.permissions.includes("VIEW_TASK") &&
                (admin ? (
                  <AdminProjectTaskOverview projectId={p.id} />
                ) : myTasks.isError || !myTasks.currentData ? (
                  <QueryState query={myTasks} />
                ) : (
                  <ProjectTaskOverview
                    tasks={p.teams.flatMap(
                      (team) => tasksByPair.get(team.id) ?? [],
                    )}
                  />
                ))
              }
              onEdit={() => form(p)}
              onArchive={() =>
                set({
                  fields: [],
                  title: t("archive"),
                  note: t("archiveHint"),
                  request: {
                    url: "/projects/" + p.id + "/archive",
                    method: "POST",
                  },
                })
              }
            />
          );
        })}
      </div>
      {!visible.length && <p className="empty">{a("noAccess")}</p>}
      {edit && (
        <Editor
          {...edit}
          close={() => set(undefined)}
          saveLabel={editedProject ? t("saveProjectDetails") : undefined}
        >
          {admin && editedProject && (
            <EditProjectTeams project={editedProject} />
          )}
        </Editor>
      )}
    </>
  );
}

function ProjectCard({
  project,
  href,
  admin,
  overview,
  onEdit,
  onArchive,
}: {
  project: Project;
  href: string;
  admin: boolean;
  overview: React.ReactNode;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const t = useTranslations("projects"),
    c = useTranslations("common"),
    a = useTranslations("auth");
  return (
    <article className="panel project-card">
      <div className={styles.projectCardTopline}>
        <div className={styles.projectCardIdentity}>
          <EntityAvatar
            avatarId={project.avatarId}
            name={project.name}
            url={`/projects/${project.id}`}
            canEdit={admin && !project.archivedAt}
          />
          <h2>
            <Link href={href + "/list"}>{project.name}</Link>
          </h2>
          <span className="project-code shrink-0">{project.key}</span>
        </div>
        <div className={styles.projectCardControls}>
          {admin && !project.archivedAt && (
            <div className={styles.projectCardActions}>
              <button
                className="icon-button"
                aria-label={c("edit")}
                onClick={onEdit}
              >
                <Pencil1Icon />
              </button>
              <button
                className="icon-button"
                aria-label={t("archive")}
                onClick={onArchive}
              >
                <ArchiveIcon />
              </button>
            </div>
          )}
          <ProjectTeamBadges teams={project.teams} />
        </div>
      </div>
      {project.description && <p className="subtle">{project.description}</p>}
      {overview}
    </article>
  );
}
export function Directory({ activeSection, profile }: Scope) {
  const t = useTranslations("projects"),
    a = useTranslations("auth"),
    c = useTranslations("common");
  const [edit, set] = useState<Edit>();
  const [expandedTeams, setExpandedTeams] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const { write } = useWrite();
  const accounts = activeSection === "users";
  const params = useSearchParams();
  const urlSearch = accounts ? (params.get("q") ?? "") : "";
  const urlRole = accounts ? params.get("role") : null;
  const selectedTeam = accounts ? "all" : (params.get("teamId") ?? "all");
  const role =
    urlRole === "ADMIN" || urlRole === "MEMBER" ? urlRole : undefined;
  const [search, setSearch] = useState(urlSearch);
  const [previousSearch, setPreviousSearch] = useState(urlSearch);
  if (urlSearch !== previousSearch) {
    setPreviousSearch(urlSearch);
    setSearch(urlSearch);
  }
  useEffect(() => {
    if (!accounts || search === urlSearch) return;
    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      if (search.trim()) url.searchParams.set("q", search);
      else url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [accounts, search, urlSearch]);
  function selectRole(value: string) {
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("role");
    else url.searchParams.set("role", value);
    window.history.pushState(null, "", url);
  }
  function selectTeam(value: string) {
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("teamId");
    else url.searchParams.set("teamId", value);
    window.history.pushState(null, "", url);
  }
  const teams = projectsApi.useTeamsQuery(undefined, { skip: accounts });
  const teamId =
    teams.data && !teams.data.some((team) => team.id === selectedTeam)
      ? "all"
      : selectedTeam;
  const userQuery = projectsApi.useDirectoryUsersInfiniteQuery(
    { q: urlSearch.trim().toLowerCase(), role },
    {
      skip: !accounts,
    },
  );
  const teamQuery = projectsApi.useDirectoryTeamsInfiniteQuery(
    teamId === "all" ? undefined : teamId,
    { skip: accounts },
  );
  const query = accounts ? userQuery : teamQuery;
  const userPages = userQuery.currentData?.pages,
    teamPages = teamQuery.currentData?.pages;
  const rows = useMemo(
    () =>
      accounts
        ? (userPages?.flatMap((page) => page.items) ?? [])
        : (teamPages?.flatMap((page) => page.items) ?? []),
    [accounts, userPages, teamPages],
  );
  const itemKey = useCallback((index: number) => rows[index].id, [rows]);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (viewport.current) viewport.current.scrollTop = 0;
  }, [urlSearch, role, teamId]);
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => (accounts ? 72 : 250),
    overscan: 4,
    getItemKey: itemKey,
  });
  const visible = virtual.getVirtualItems();
  const lastIndex = visible.at(-1)?.index ?? -1;
  const { hasNextPage, isFetching, isError, fetchNextPage } = query;
  useEffect(() => {
    if (lastIndex >= rows.length - 4 && hasNextPage && !isFetching && !isError)
      void fetchNextPage();
  }, [lastIndex, rows.length, hasNextPage, isFetching, isError, fetchNextPage]);
  const label = accounts ? t("newUser") : t("newTeam");
  function toggleTeam(id: string) {
    setExpandedTeams((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const typeOptions = [
    { value: "FUNCTIONAL", label: t("functional") },
    { value: "CROSS_FUNCTIONAL", label: t("cross") },
  ];
  function open(id?: string) {
    const record = rows.find((row) => row.id === id);
    const u = record && "email" in record ? record : undefined;
    const team = record && "type" in record ? record : undefined;
    set({
      title: id ? (accounts ? c("edit") : t("editTeam")) : label,
      request: {
        url: "/" + activeSection + (id ? "/" + id : ""),
        method: id ? "PATCH" : "POST",
      },
      fields: accounts
        ? [
            {
              name: "displayName",
              label: t("name"),
              value: u?.displayName,
              width: "wide",
            },
            {
              name: "role",
              label: t("role"),
              value: u?.role ?? "MEMBER",
              width: "compact",
              options: [
                { label: a("member"), value: "MEMBER" },
                { label: a("admin"), value: "ADMIN" },
              ],
            },
            {
              name: "email",
              label: a("email"),
              type: "email",
              value: u?.email,
              width: id ? "wide" : undefined,
            },
            ...(id
              ? [
                  {
                    name: "disabled",
                    label: t("accountStatus"),
                    value: u?.disabledAt ? "true" : "false",
                    width: "compact" as const,
                    locked: id === profile.user.id,
                    parse: (value: string) => value === "true",
                    options: [
                      { value: "false", label: t("accountActive") },
                      { value: "true", label: t("accountDisabled") },
                    ],
                  },
                ]
              : [{ name: "password", label: a("password"), type: "password" }]),
          ]
        : [
            {
              name: "name",
              label: t("name"),
              value: team?.name,
              width: "wide",
            },
            {
              name: "type",
              label: t("type"),
              value: team?.type ?? "FUNCTIONAL",
              width: "compact",
              options: typeOptions,
            },
            {
              name: "description",
              label: t("description"),
              value: team?.description ?? undefined,
              optional: true,
              multiline: true,
              maxLength: TEAM_DESCRIPTION_MAX_LENGTH,
              width: "wide",
            },
          ],
    });
  }
  return (
    <>
      <div className={accounts ? "toolbar user-directory-toolbar" : "toolbar"}>
        {accounts && (
          <div className="user-directory-filters">
            <input
              type="search"
              value={search}
              maxLength={254}
              aria-label={t("searchUsers")}
              placeholder={t("searchUsers")}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="flex gap-4 items-center">
              <p>Role</p>
              <Choice
                label=""
                className="filter-choice"
                value={role ?? "all"}
                onChange={selectRole}
                options={[
                  { value: "all", label: t("allRoles") },
                  { value: "ADMIN", label: a("admin") },
                  { value: "MEMBER", label: a("member") },
                ]}
              />
            </div>
          </div>
        )}
        <button className="primary" onClick={() => open()}>
          <PlusIcon />
          {label}
        </button>
        {!accounts && (
          <TeamDirectoryFilters
            teams={teams.data ?? []}
            teamId={teamId}
            selectTeam={selectTeam}
          />
        )}
      </div>
      {!accounts && teams.isError && <QueryState query={teams} />}
      <div
        ref={viewport}
        className="panel"
        style={{ maxHeight: "70dvh", overflow: "auto" }}
      >
        <div style={{ height: virtual.getTotalSize(), position: "relative" }}>
          {visible.map((item) => {
            const row = rows[item.index];
            return (
              <div
                key={row.id}
                ref={virtual.measureElement}
                data-index={item.index}
                className="rows"
                style={{
                  position: "absolute",
                  width: "100%",
                  top: 0,
                  transform: "translateY(" + item.start + "px)",
                }}
              >
                {"email" in row ? (
                  <div key={row.id} className="row user-directory-row">
                    <div>
                      <Link
                        className="font-semibold text-accent-strong hover:underline"
                        href={`/admin/users/${row.id}`}
                      >
                        {row.displayName}
                      </Link>
                      <div className="subtle">{row.email}</div>
                    </div>
                    <span className="user-role-pill" data-role={row.role}>
                      {a(row.role === "ADMIN" ? "admin" : "member")}
                    </span>
                    <div className="user-directory-actions">
                      <button
                        className="secondary"
                        onClick={() => open(row.id)}
                      >
                        {c("edit")}
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          write({
                            url: "/users/" + row.id,
                            method: "PATCH",
                            data: { disabled: !row.disabledAt },
                          })
                        }
                      >
                        {t(row.disabledAt ? "enable" : "disabled")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <TeamDirectoryCard
                    team={row}
                    expanded={expandedTeams.has(row.id)}
                    toggle={() => toggleTeam(row.id)}
                    editTeam={() => open(row.id)}
                    openEditor={set}
                  />
                )}
              </div>
            );
          })}
        </div>
        {accounts &&
          query.currentData &&
          !rows.length &&
          !query.isFetching &&
          !query.isError && <p className="empty">{t("noUsersFound")}</p>}
        {(query.isFetching || query.isError) && (
          <QueryState
            query={{
              error: query.error,
              refetch: query.isFetchNextPageError
                ? query.fetchNextPage
                : query.refetch,
            }}
          />
        )}
      </div>
      {edit && <Editor {...edit} close={() => set(undefined)} />}
    </>
  );
}
