import { useEffect, useMemo, useState } from "react";
import { Accordion } from "radix-ui";
import {
  ChevronDownIcon,
  Cross2Icon,
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { permission, presets, type Permission } from "@colen/shared";
import { Choice, Check } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
import { Modal } from "@/components/ui/Modal";
import { projectsApi, type Member } from "@/services/projectsApi";
import type { User } from "@colen/shared";
import { useWrite } from "@/hooks/useWrite";
import type { ProjectScope } from "@/layouts/Workspace";

export function Members(scope: ProjectScope) {
  const { projectApiPath, admin, profile, project } = scope;
  const t = useTranslations("projects"),
    c = useTranslations("common");
  const [edit, set] = useState<Member | null>();
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const members = projectsApi.useMembersQuery(projectApiPath);
  const list = members.currentData;
  const users = projectsApi.useUsersQuery(undefined, { skip: !admin });
  if (members.error || !list) return <QueryState query={members} />;
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replaceAll("đ", "d");
  const term = normalize(search.trim());
  const matching = list.filter(({ user }) =>
    normalize(user.displayName).includes(term),
  );
  const groups = [
    ...project.teams.map((team) => ({
      id: team.teamId,
      name: team.name,
      avatarId: team.avatarId,
      members: matching.filter((member) =>
        member.teamIds.includes(team.teamId),
      ),
    })),
    {
      id: "other",
      name: t("membersWithoutVisibleTeam"),
      avatarId: undefined,
      members: matching.filter((member) => !member.teamIds.length),
    },
  ].filter((group) => group.members.length);
  return (
    <>
      <div className="toolbar">
        <SearchBox
          label={t("searchProjectMembers")}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setCollapsed([]);
          }}
        />
        {admin && (
          <button className="primary" onClick={() => set(null)}>
            {t("addMember")}
          </button>
        )}
      </div>
      {!groups.length && (
        <p className="empty">{term ? t("noMatchingMembers") : c("empty")}</p>
      )}
      <Accordion.Root
        type="multiple"
        className="stack"
        value={groups
          .filter((group) => !collapsed.includes(group.id))
          .map((group) => group.id)}
        onValueChange={(open) =>
          setCollapsed(
            groups
              .filter((group) => !open.includes(group.id))
              .map((group) => group.id),
          )
        }
      >
        {groups.map((group) => (
          <Accordion.Item className="panel" key={group.id} value={group.id}>
            <Accordion.Header asChild>
              <h2>
                <Accordion.Trigger className="group flex w-full items-center gap-2 px-3 py-3 text-start">
                  <ChevronDownIcon
                    aria-hidden
                    className="shrink-0 group-data-[state=closed]:-rotate-90"
                  />
                  {group.avatarId && (
                    // The avatar is decorative because the team name follows it.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/avatars/${group.avatarId}.svg`}
                      alt=""
                      width={24}
                      height={24}
                      className="shrink-0"
                    />
                  )}
                  <span className="grow wrap-anywhere">{group.name}</span>
                  <span className="subtle">{group.members.length}</span>
                </Accordion.Trigger>
              </h2>
            </Accordion.Header>
            <Accordion.Content className="rows">
              {group.members.map((m) => (
                <div className="row" key={m.user.id}>
                  {admin ? (
                    <Link
                      href={`/admin/users/${m.user.id}`}
                      aria-label={m.user.displayName}
                      className="shrink-0 rounded-full focus-visible:outline"
                    >
                      <InitialsAvatar name={m.user.displayName} />
                    </Link>
                  ) : (
                    <InitialsAvatar name={m.user.displayName} />
                  )}
                  <div className="min-w-0 grow wrap-anywhere">
                    {admin ? (
                      <Link
                        href={`/admin/users/${m.user.id}`}
                        className="font-semibold hover:underline focus-visible:underline"
                      >
                        {m.user.displayName}
                      </Link>
                    ) : (
                      <strong>{m.user.displayName}</strong>
                    )}
                    <p className="subtle">
                      {t(m.preset === "MANAGER" ? "manager" : "base")}
                    </p>
                  </div>
                  <button
                    className="secondary"
                    disabled={
                      !admin &&
                      (m.user.id === profile.user.id ||
                        m.preset === "MANAGER" ||
                        m.permissions.includes("MANAGE_PERMISSIONS"))
                    }
                    onClick={() => set(m)}
                  >
                    {t("permissions")}
                  </button>
                </div>
              ))}
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
      {edit !== undefined &&
        (edit ? (
          <PermissionForm
            scope={scope}
            member={edit}
            close={() => set(undefined)}
          />
        ) : (
          <AddProjectMembersDialog
            scope={scope}
            members={list}
            users={users.data ?? []}
            close={() => set(undefined)}
          />
        ))}
    </>
  );
}
function AddProjectMembersDialog({
  scope,
  members,
  users,
  close,
}: {
  scope: ProjectScope;
  members: (Member & { teamIds: string[] })[];
  users: User[];
  close: () => void;
}) {
  const t = useTranslations("projects"),
    c = useTranslations("common"),
    p = useTranslations("permissions");
  const [teamId, setTeamId] = useState("");
  const isAllTeam = teamId === "all";
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [preset, setPreset] = useState<"BASE_MEMBER" | "MANAGER">(
    "BASE_MEMBER",
  );
  const [keys, setKeys] = useState<Permission[]>(presets.BASE_MEMBER);
  const [failed, setFailed] = useState<string[]>([]);
  const roster = projectsApi.useRosterQuery(teamId, {
    skip: !teamId || isAllTeam,
  });
  const teamDirectory = projectsApi.useDirectoryTeamsInfiniteQuery(undefined, {
    skip: !isAllTeam,
  });
  const { hasNextPage, isFetching, isError, fetchNextPage } = teamDirectory;
  useEffect(() => {
    if (isAllTeam && hasNextPage && !isFetching && !isError)
      void fetchNextPage();
  }, [isAllTeam, hasNextPage, isFetching, isError, fetchNextPage]);
  const teamPages = teamDirectory.currentData?.pages;
  const teamsByUser = useMemo(() => {
    const result = new Map<
      string,
      NonNullable<typeof teamPages>[number]["items"]
    >();
    for (const team of teamPages?.flatMap((page) => page.items) ?? []) {
      for (const member of team.members) {
        const teams = result.get(member.userId) ?? [];
        teams.push(team);
        result.set(member.userId, teams);
      }
    }
    return result;
  }, [teamPages]);
  const [manage, { isLoading }] = projectsApi.useManageMutation();
  const rosterIds = new Set(
    (roster.currentData ?? []).map((row) => row.userId),
  );
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replaceAll("đ", "d");
  const term = normalize(search.trim());
  const available = users.filter(
    (user) =>
      !user.disabledAt &&
      user.role === "MEMBER" &&
      (isAllTeam
        ? !members.some((member) => member.user.id === user.id)
        : rosterIds.has(user.id) &&
          !members.some(
            (member) =>
              member.user.id === user.id && member.teamIds.includes(teamId),
          )) &&
      normalize(`${user.displayName} ${user.email}`).includes(term),
  );

  async function addSelected() {
    if (!teamId || !selected.length || isLoading) return;
    const failedIds: string[] = [];
    let added = 0;
    for (const userId of selected) {
      const existing = members.find((member) => member.user.id === userId);
      if (!existing) {
        const created = await manage({
          method: "POST",
          url: scope.projectApiPath + "/members",
          data: { userId, preset, permissions: keys },
        });
        const alreadyMember =
          created.error &&
          "code" in created.error &&
          created.error.code === "ALREADY_MEMBER";
        if (created.error && !alreadyMember) {
          failedIds.push(userId);
          continue;
        }
      }
      if (isAllTeam) {
        added++;
        continue;
      }
      const assigned = await manage({
        method: "PUT",
        url: `${scope.projectApiPath}/teams/${teamId}/members/${userId}`,
      });
      if (assigned.error) failedIds.push(userId);
      else added++;
    }
    setFailed(failedIds);
    setSelected(failedIds);
    if (failedIds.length) {
      toast.error(t("addProjectMembersFailed", { count: failedIds.length }));
    } else {
      toast.success(t("projectMembersAdded", { count: added }));
      close();
    }
  }

  return (
    <Modal
      title={t("addMember")}
      close={close}
      className="add-project-members-dialog"
    >
      <div className="stack">
        <Choice
          label={t("team")}
          value={teamId}
          options={[
            { value: "all", label: t("allTeams"), centered: true },
            ...scope.project.teams.map(({ teamId: id, name, avatarId }) => ({
              value: id,
              label: name,
              avatarId,
            })),
          ]}
          placeholder={t("chooseTeamForMembers")}
          onChange={(id) => {
            setTeamId(id);
            setSelected([]);
            setFailed([]);
          }}
        />
        {teamId && (
          <>
            <SearchBox
              label={t(
                isAllTeam ? "searchProjectMembers" : "searchTeamMembers",
              )}
              value={search}
              onChange={setSearch}
            />
            {isAllTeam &&
            (teamDirectory.isError ||
              !teamDirectory.currentData ||
              hasNextPage) ? (
              <QueryState query={teamDirectory} />
            ) : !isAllTeam && !roster.currentData ? (
              <QueryState query={roster} />
            ) : available.length ? (
              <div className="panel rows max-h-[min(38vh,20rem)] overflow-y-auto">
                {available.map((user) => (
                  <div className="row" key={user.id}>
                    <Check
                      label={
                        <span className="grid min-w-0 gap-1">
                          <span className="inline-flex items-center gap-2 leading-5">
                            <InitialsAvatar name={user.displayName} size={20} />
                            {user.displayName}
                          </span>
                          <span className="subtle">{user.email}</span>
                          {isAllTeam && (
                            <span className="flex flex-wrap gap-2">
                              {(teamsByUser.get(user.id) ?? []).map((team) => (
                                <span
                                  key={team.id}
                                  className="inline-flex items-center gap-1 text-xs text-text-muted"
                                >
                                  <SystemAvatar
                                    avatarId={team.avatarId}
                                    size={16}
                                  />
                                  {team.name}
                                </span>
                              ))}
                            </span>
                          )}
                        </span>
                      }
                      checked={selected.includes(user.id)}
                      onChange={(checked) => {
                        setFailed((ids) => ids.filter((id) => id !== user.id));
                        setSelected((ids) =>
                          checked
                            ? [...ids, user.id]
                            : ids.filter((id) => id !== user.id),
                        );
                      }}
                    />
                    {failed.includes(user.id) && (
                      <span className="subtle">{t("retry")}</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty">
                {term
                  ? t("noMatchingMembers")
                  : t(
                      isAllTeam
                        ? "noAvailableProjectMembers"
                        : "noAvailableTeamMembers",
                    )}
              </p>
            )}
            <Choice
              label={t("role")}
              value={preset}
              options={[
                { value: "BASE_MEMBER", label: t("base") },
                { value: "MANAGER", label: t("manager") },
              ]}
              onChange={(value) => {
                const next = value === "MANAGER" ? "MANAGER" : "BASE_MEMBER";
                setPreset(next);
                setKeys(presets[next]);
              }}
            />
            <small className="subtle">
              {t("roleOnlyForNewProjectMembers")}
            </small>
            <div className="check-grid">
              {permission.options.map((key) => (
                <Check
                  key={key}
                  label={p(key)}
                  checked={keys.includes(key)}
                  onChange={(checked) =>
                    setKeys((current) =>
                      checked
                        ? [...current, key]
                        : current.filter((item) => item !== key),
                    )
                  }
                />
              ))}
            </div>
          </>
        )}
        <div className="row justify-end">
          <button type="button" className="secondary" onClick={close}>
            {c("cancel")}
          </button>
          <button
            type="button"
            className="primary"
            disabled={!teamId || !selected.length || isLoading}
            onClick={addSelected}
          >
            {t("addSelectedProjectMembers", { count: selected.length })}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function PermissionForm({
  scope,
  member,
  close,
}: {
  scope: ProjectScope;
  member: Member;
  close: () => void;
}) {
  const t = useTranslations("projects"),
    c = useTranslations("common"),
    p = useTranslations("permissions");
  const [preset, setPreset] = useState(member.preset),
    [keys, setKeys] = useState<Permission[]>(member.permissions);
  const { write, isLoading } = useWrite();
  return (
    <Modal title={member?.user.displayName ?? t("addMember")} close={close}>
      <div className="stack">
        <Choice
          label={t("role")}
          disabled={!scope.admin}
          value={preset}
          options={[
            { value: "BASE_MEMBER", label: t("base") },
            { value: "MANAGER", label: t("manager") },
          ]}
          onChange={(v) => {
            const k = v === "MANAGER" ? "MANAGER" : "BASE_MEMBER";
            setPreset(k);
            setKeys(presets[k]);
          }}
        />
        <div className="check-grid">
          {permission.options.map((key) => (
            <Check
              key={key}
              label={p(key)}
              checked={keys.includes(key)}
              disabled={
                !scope.admin &&
                (key === "MANAGE_PERMISSIONS" ||
                  !scope.project.permissions.includes(key))
              }
              onChange={(on) =>
                setKeys(on ? [...keys, key] : keys.filter((x) => x !== key))
              }
            />
          ))}
        </div>
        {!scope.admin && <small>{t("locked")}</small>}
        <button
          disabled={isLoading}
          className="primary"
          onClick={() =>
            write(
              {
                url:
                  scope.projectApiPath +
                  "/members/" +
                  member.user.id +
                  "/permissions",
                method: "PUT",
                version: member.version,
                data: { preset, permissions: keys },
              },
              close,
            )
          }
        >
          {c("save")}
        </button>
      </div>
    </Modal>
  );
}

export function ProjectTeams({ projectApiPath, project }: ProjectScope) {
  const t = useTranslations("projects"),
    c = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const groups = projectsApi.useTeamsQuery(undefined, {
    skip: !!project.archivedAt,
  });
  const [manage, { isLoading }] = projectsApi.useManageMutation();
  const linked = new Set(project.teams.map(({ teamId }) => teamId));
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replaceAll("đ", "d");
  const term = normalize(search.trim());
  const available = (groups.currentData ?? []).filter(
    (group) => !linked.has(group.id) && normalize(group.name).includes(term),
  );
  const hasAvailableTeams = (groups.currentData ?? []).some(
    (group) => !linked.has(group.id),
  );
  const [failed, setFailed] = useState<string[]>([]);

  function close() {
    setOpen(false);
    setSearch("");
    setSelected([]);
    setFailed([]);
  }

  async function attachSelected() {
    if (isLoading || project.archivedAt || !selected.length) return;
    const failures: string[] = [];
    for (const teamId of selected) {
      const result = await manage({
        method: "POST",
        url: projectApiPath + "/teams",
        data: { teamId },
      });
      if (result.error) failures.push(teamId);
    }
    setFailed(failures);
    setSelected(failures);
    if (failures.length) {
      toast.error(t("attachTeamsFailed", { count: failures.length }));
    } else {
      toast.success(t("teamsAttached"));
      close();
    }
  }

  return (
    <div className="stack">
      <div className="section-heading">
        <h2>{t("attachedTeams")}</h2>
        {!project.archivedAt && (
          <button
            type="button"
            className="primary"
            disabled={groups.isError || !hasAvailableTeams}
            onClick={() => setOpen(true)}
          >
            {t("attach")}
          </button>
        )}
      </div>
      {project.teams.length ? (
        <ul className="panel rows" aria-label={t("attachedTeams")}>
          {project.teams.map(({ teamId, name, avatarId }) => (
            <li className="row" key={teamId}>
              <strong className="inline-flex items-center gap-2">
                <SystemAvatar avatarId={avatarId} size={28} />
                {name}
              </strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{t("noAttachedTeams")}</p>
      )}
      {project.archivedAt && <p className="subtle">{t("archiveHint")}</p>}
      {groups.isError && <QueryState query={groups} />}
      {open && (
        <Modal title={t("attach")} close={close}>
          <div className="stack">
            <SearchBox
              label={t("searchAvailableTeams")}
              value={search}
              onChange={setSearch}
            />
            {!groups.currentData ? (
              <QueryState query={groups} />
            ) : available.length ? (
              <div className="panel rows max-h-[min(50vh,24rem)] overflow-y-auto">
                {available.map((group) => (
                  <div className="row" key={group.id}>
                    <Check
                      label={
                        <span className="inline-flex items-center gap-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/avatars/${group.avatarId}.svg`}
                            alt=""
                            width={24}
                            height={24}
                          />
                          {group.name}
                        </span>
                      }
                      checked={selected.includes(group.id)}
                      onChange={(checked) => {
                        setFailed((ids) => ids.filter((id) => id !== group.id));
                        setSelected((ids) =>
                          checked
                            ? [...ids, group.id]
                            : ids.filter((id) => id !== group.id),
                        );
                      }}
                    />
                    {failed.includes(group.id) && (
                      <span className="subtle">{t("retry")}</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty">
                {term ? t("noMatchingTeams") : t("noAvailableTeams")}
              </p>
            )}
            <div className="row justify-end">
              <button type="button" className="secondary" onClick={close}>
                {c("cancel")}
              </button>
              <button
                type="button"
                className="primary"
                disabled={!selected.length || isLoading}
                onClick={attachSelected}
              >
                {t("attachSelectedTeams", { count: selected.length })}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function SearchBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const c = useTranslations("common");
  return (
    <div className="relative flex min-w-0 max-w-full flex-1">
      <MagnifyingGlassIcon
        aria-hidden
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${value ? "right-10" : "right-3"}`}
      />
      <input
        type="text"
        role="searchbox"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full min-w-0 pl-4 ${value ? "pr-16" : "pr-9"}`}
      />
      {value && (
        <button
          type="button"
          aria-label={c("clearSearch")}
          className="icon-button search-clear absolute right-1 top-1/2 -translate-y-1/2"
          onClick={() => onChange("")}
        >
          <Cross2Icon aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Activity({ projectApiPath }: ProjectScope) {
  const t = useTranslations("projects"),
    locale = useLocale();
  const [action, setAction] = useState(""),
    [actor, setActor] = useState(""),
    [page, setPage] = useState(1);
  const logsQuery = projectsApi.useAuditQuery({
    url: projectApiPath + "/audit-logs",
    params: { action: action || undefined, actorId: actor || undefined, page },
  });
  const logs = logsQuery.currentData;
  return (
    <>
      <div className="toolbar">
        <input
          aria-label={t("action")}
          placeholder={t("action")}
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
        />
        <input
          aria-label={t("actor")}
          placeholder={t("actor")}
          value={actor}
          onChange={(e) => {
            setActor(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <div className="panel rows">
        {logsQuery.error || !logs ? (
          <QueryState query={logsQuery} />
        ) : (
          logs.items.map((l) => (
            <details key={l.id}>
              <summary>
                {new Date(l.at).toLocaleString(locale, {
                  timeZone: "Asia/Ho_Chi_Minh",
                })}{" "}
                · {l.action} · {l.actorId}
              </summary>
              <pre>
                {JSON.stringify({ before: l.before, after: l.after }, null, 2)}
              </pre>
            </details>
          ))
        )}
      </div>
      <div className="toolbar">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          {t("previous")}
        </button>
        {page}
        <button
          disabled={page >= (logs?.meta.totalPages ?? 0)}
          onClick={() => setPage(page + 1)}
        >
          {t("next")}
        </button>
      </div>
    </>
  );
}
