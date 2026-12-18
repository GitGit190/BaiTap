import { useState } from "react";
import { Accordion } from "radix-ui";
import { ChevronDownIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { permission, presets, type Permission } from "@colen/shared";
import { Choice, Check } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import { Modal } from "@/components/ui/Modal";
import { projectsApi, type Member } from "@/services/projectsApi";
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
      members: matching.filter((member) =>
        member.teamIds.includes(team.teamId),
      ),
    })),
    {
      id: "other",
      name: t("membersWithoutVisibleTeam"),
      members: matching.filter((member) => !member.teamIds.length),
    },
  ].filter((group) => group.members.length);
  return (
    <>
      <div className="toolbar">
        <label className="search">
          <input
            type="search"
            aria-label={t("searchProjectMembers")}
            placeholder={t("searchProjectMembers")}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCollapsed([]);
            }}
          />
          <MagnifyingGlassIcon aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
        </label>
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
                  <span className="grow wrap-anywhere">{group.name}</span>
                  <span className="subtle">{group.members.length}</span>
                </Accordion.Trigger>
              </h2>
            </Accordion.Header>
            <Accordion.Content className="rows">
              {group.members.map((m) => (
                <div className="row" key={m.user.id}>
                  <InitialsAvatar name={m.user.displayName} />
                  <div className="min-w-0 grow wrap-anywhere">
                    <strong>{m.user.displayName}</strong>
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
      {edit !== undefined && (
        <PermissionForm
          scope={scope}
          member={edit}
          options={(users.data ?? [])
            .filter(
              (u) =>
                !u.disabledAt &&
                u.role === "MEMBER" &&
                !list?.some((m) => m.user.id === u.id),
            )
            .map((u) => ({ label: u.email, value: u.id }))}
          close={() => set(undefined)}
        />
      )}
    </>
  );
}
function PermissionForm({
  scope,
  member,
  options,
  close,
}: {
  scope: ProjectScope;
  member: Member | null;
  options: { label: string; value: string }[];
  close: () => void;
}) {
  const t = useTranslations("projects"),
    c = useTranslations("common"),
    p = useTranslations("permissions");
  const [uid, setUid] = useState(member?.user.id ?? ""),
    [preset, setPreset] = useState(member?.preset ?? "BASE_MEMBER"),
    [keys, setKeys] = useState<Permission[]>(
      member?.permissions ?? presets.BASE_MEMBER,
    );
  const { write, isLoading } = useWrite();
  return (
    <Modal title={member?.user.displayName ?? t("addMember")} close={close}>
      <div className="stack">
        {!member && (
          <Choice
            label={t("user")}
            value={uid}
            options={options}
            onChange={setUid}
          />
        )}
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
          disabled={!uid || isLoading}
          className="primary"
          onClick={() =>
            write(
              {
                url:
                  scope.projectApiPath +
                  "/members" +
                  (member ? "/" + uid + "/permissions" : ""),
                method: member ? "PUT" : "POST",
                version: member?.version,
                data: {
                  preset,
                  permissions: keys,
                  ...(!member ? { userId: uid } : {}),
                },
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
  const [team, setTeam] = useState(""),
    [user, setUser] = useState(""),
    [remove, setRemove] = useState(""),
    [replacement, replace] = useState("none");
  const [link, setLink] = useState("");
  const { write, isLoading } = useWrite();
  const groups = projectsApi.useTeamsQuery(),
    members = projectsApi.useMembersQuery(projectApiPath);
  const teamId = team || project.teams[0]?.teamId || "";
  const roster = projectsApi.useRosterQuery(teamId, { skip: !teamId });
  const path = projectApiPath + "/teams/" + teamId;
  const { currentData: people = [] } = projectsApi.useAssigneesQuery(path, {
    skip: !teamId,
  });
  const removal = path + "/members/" + remove;
  const impact = projectsApi.useImpactQuery(removal, { skip: !remove });
  return (
    <div className="stack">
      <div className="toolbar">
        <Link className="secondary" href="/admin/teams">
          {t("manageTeams")}
        </Link>
        <Choice
          label={t("attach")}
          value={link}
          options={(groups.data ?? [])
            .filter((g) => !project.teams.some((x) => x.teamId === g.id))
            .map((g) => ({ value: g.id, label: g.name }))}
          onChange={setLink}
        />
        <button
          className="primary"
          disabled={!link || isLoading}
          onClick={() =>
            write(
              {
                method: "POST",
                url: projectApiPath + "/teams",
                data: { teamId: link },
              },
              () => setLink(""),
            )
          }
        >
          {t("attach")}
        </button>
      </div>
      {teamId && (
        <>
          <h2>{t("membership")}</h2>
          <p className="subtle">{t("rosterHint")}</p>
          <div className="toolbar">
            <Choice
              label={t("team")}
              value={teamId}
              options={project.teams.map((g) => ({
                value: g.teamId,
                label: g.name,
              }))}
              onChange={(v) => {
                setTeam(v);
                setUser("");
              }}
            />
            <Choice
              label={t("user")}
              value={user}
              options={(members.currentData ?? [])
                .filter(
                  (m) =>
                    roster.currentData?.some((r) => r.userId === m.user.id) &&
                    !people.some((u) => u.id === m.user.id),
                )
                .map((m) => ({ value: m.user.id, label: m.user.displayName }))}
              onChange={setUser}
            />
            <button
              className="secondary"
              disabled={!user || isLoading}
              onClick={() =>
                write({ method: "PUT", url: path + "/members/" + user }, () =>
                  setUser(""),
                )
              }
            >
              {t("assign")}
            </button>
          </div>
          <div className="panel rows">
            {people.map((u) => (
              <div className="row" key={u.id}>
                <strong className="grow">
                  {u.displayName}{" "}
                  <small className="subtle">
                    {
                      roster.currentData?.find((m) => m.userId === u.id)
                        ?.jobTitle
                    }
                  </small>
                </strong>
                <button
                  className="secondary"
                  onClick={() => {
                    setRemove(u.id);
                    replace("none");
                  }}
                >
                  {c("remove")}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {remove && (
        <Modal title={c("remove")} close={() => setRemove("")}>
          <div className="stack">
            {impact.error || !impact.currentData ? (
              <QueryState query={impact} />
            ) : (
              <p>
                {t("removeHint", { count: impact.currentData.assignedCount })}
              </p>
            )}
            <Choice
              label={t("replacement")}
              value={replacement}
              onChange={replace}
              options={[
                { label: t("unassigned"), value: "none" },
                ...people
                  .filter((u) => u.id !== remove)
                  .map((u) => ({ value: u.id, label: u.displayName })),
              ]}
            />
            <button
              className="primary"
              disabled={!!impact.error || !impact.currentData || isLoading}
              onClick={() =>
                write(
                  {
                    url: removal + "/remove",
                    method: "POST",
                    data: {
                      replacementId:
                        replacement === "none" ? null : replacement,
                    },
                  },
                  () => setRemove(""),
                )
              }
            >
              {c("confirm")}
            </button>
          </div>
        </Modal>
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
