import { useState, type ComponentProps } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  PlusIcon,
  Pencil1Icon,
  ArchiveIcon,
  GearIcon,
} from "@radix-ui/react-icons";
import type { Scope } from "@/layouts/Workspace";
import { Editor } from "./Editor";
import { projectsApi } from "@/services/projectsApi";
import { useWrite } from "@/hooks/useWrite";
import { Choice } from "@/components/ui/Controls";

type Edit = Omit<ComponentProps<typeof Editor>, "close">;
export function Projects({ profile, admin }: Scope) {
  const t = useTranslations("projects"),
    c = useTranslations("common"),
    a = useTranslations("auth");
  const [archived, setArchived] = useState(false);
  const visible = profile.projects.filter((p) => !!p.archivedAt === archived);
  const [edit, set] = useState<Edit>();
  function form(p?: Scope["project"]) {
    set({
      title: p ? c("edit") : t("newProject"),
      request: {
        method: p ? "PATCH" : "POST",
        url: "/projects" + (p ? "/" + p.id : ""),
      },
      fields: [
        { name: "name", value: p?.name, label: t("projectName") },
        { name: "key", label: t("key"), value: p?.key },
        {
          name: "description",
          label: t("description"),
          value: p?.description ?? "",
          optional: true,
        },
      ],
    });
  }
  return (
    <>
      <div className="toolbar">
        <span className="subtle">
          {visible.length} · {profile.user.displayName}
        </span>
        {profile.projects.some((p) => p.archivedAt) && (
          <Choice
            label={t("projects")}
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
      <div className="project-grid">
        {visible.map((p) => {
          const href = "/projects/" + p.key;
          return (
            <article key={p.id} className="panel project-card">
              <div className="flex items-center justify-between">
                <span className="project-code">{p.key}</span>
                {admin && !p.archivedAt && (
                  <div>
                    <button
                      className="icon-button"
                      aria-label={c("edit")}
                      onClick={() => form(p)}
                    >
                      <Pencil1Icon />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={t("archive")}
                      onClick={() =>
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
                    >
                      <ArchiveIcon />
                    </button>
                  </div>
                )}
              </div>
              <h2>
                <Link href={href + "/list"}>{p.name}</Link>
              </h2>
              {p.description && <p className="subtle">{p.description}</p>}
              <div className="project-links">
                <span className="subtle">
                  {a("teamCount", { count: p.teams.length })}
                </span>
                {p.teams.map((team) => (
                  <Link
                    key={team.id}
                    className="team-pill"
                    href={href + "/teams/" + team.teamId + "/board"}
                  >
                    {team.name}
                  </Link>
                ))}
                {admin && !p.archivedAt && (
                  <Link
                    className="ml-auto gap-1"
                    href={href + "/settings/teams"}
                  >
                    <GearIcon aria-hidden="true" />
                    {t("manage")}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!visible.length && <p className="empty">{a("noAccess")}</p>}
      {edit && <Editor {...edit} close={() => set(undefined)} />}
    </>
  );
}
function Roster({ teamId }: { teamId: string }) {
  const users = projectsApi.useUsersQuery(),
    members = projectsApi.useRosterQuery(teamId);
  return (
    <ul className="subtle">
      {members.currentData?.map((m) => (
        <li key={m.userId}>
          {users.data?.find((u) => u.id === m.userId)?.displayName}
          {m.jobTitle ? " · " + m.jobTitle : ""}
        </li>
      ))}
    </ul>
  );
}
export function Directory({ area }: Scope) {
  const t = useTranslations("projects"),
    a = useTranslations("auth"),
    c = useTranslations("common");
  const [edit, set] = useState<Edit>(),
    [member, choose] = useState("");
  const { write } = useWrite();
  const users = projectsApi.useUsersQuery(),
    teams = projectsApi.useTeamsQuery();
  const accounts = area === "users",
    label = accounts ? t("newUser") : t("newTeam");
  const typeOptions = [
    { value: "FUNCTIONAL", label: t("functional") },
    { value: "CROSS_FUNCTIONAL", label: t("cross") },
  ];
  function open(id?: string) {
    const u = users.data?.find((x) => x.id === id),
      team = teams.data?.find((x) => x.id === id);
    set({
      title: id ? c("edit") : label,
      request: {
        url: "/" + area + (id ? "/" + id : ""),
        method: id ? "PATCH" : "POST",
      },
      fields: accounts
        ? [
            { name: "displayName", label: t("name"), value: u?.displayName },
            ...(!id
              ? [
                  { name: "email", label: a("email"), type: "email" },
                  { name: "password", label: a("password"), type: "password" },
                  {
                    name: "role",
                    label: t("role"),
                    value: "MEMBER",
                    options: [
                      { label: a("member"), value: "MEMBER" },
                      { label: a("admin"), value: "ADMIN" },
                    ],
                  },
                ]
              : []),
          ]
        : [
            { name: "name", label: t("name"), value: team?.name },
            {
              name: "type",
              label: t("type"),
              value: team?.type ?? "FUNCTIONAL",
              options: typeOptions,
            },
          ],
    });
  }
  return (
    <>
      <div className="toolbar">
        <button className="primary" onClick={() => open()}>
          <PlusIcon />
          {label}
        </button>
        {!accounts && (
          <Choice
            label={t("user")}
            options={(users.data ?? []).map((u) => ({
              label: u.email,
              value: u.id,
            }))}
            value={member}
            onChange={choose}
          />
        )}
      </div>
      <div className="panel rows">
        {accounts
          ? users.data?.map((u) => (
              <div key={u.id} className="row">
                <div className="grow">
                  <strong>{u.displayName}</strong>
                  <div className="subtle">
                    {u.email} · {a(u.role === "ADMIN" ? "admin" : "member")}
                  </div>
                </div>
                <button className="secondary" onClick={() => open(u.id)}>
                  {c("edit")}
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    write({
                      url: "/users/" + u.id,
                      method: "PATCH",
                      data: { disabled: !u.disabledAt },
                    })
                  }
                >
                  {t(u.disabledAt ? "enable" : "disabled")}
                </button>
              </div>
            ))
          : teams.data?.map((team) => {
              const url = "/teams/" + team.id + "/members/" + member;
              return (
                <div key={team.id} className="row">
                  <div className="grow">
                    <strong>{team.name}</strong>
                    <Roster teamId={team.id} />
                    <p className="subtle">
                      {t(team.type === "FUNCTIONAL" ? "functional" : "cross")}
                    </p>
                  </div>
                  <button className="secondary" onClick={() => open(team.id)}>
                    {c("edit")}
                  </button>
                  <button
                    className="secondary"
                    disabled={!member}
                    onClick={() =>
                      set({
                        title: t("addMember"),
                        fields: [
                          { name: "jobTitle", label: t("job"), optional: true },
                        ],
                        request: { url, method: "PUT" },
                      })
                    }
                  >
                    {t("addMember")}
                  </button>
                  <button
                    className="secondary"
                    disabled={!member}
                    onClick={() =>
                      set({
                        title: c("remove"),
                        fields: [],
                        note:
                          team.name +
                          " · " +
                          users.data?.find((u) => u.id === member)?.email,
                        request: { url, method: "DELETE" },
                      })
                    }
                  >
                    {c("remove")}
                  </button>
                </div>
              );
            })}
      </div>
      {edit && <Editor {...edit} close={() => set(undefined)} />}
    </>
  );
}
