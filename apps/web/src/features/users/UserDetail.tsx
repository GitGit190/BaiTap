import { useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { QueryState } from "@/components/ui/QueryState";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
import type { MembershipTarget } from "@colen/shared";
import type { Scope } from "@/layouts/Workspace";
import { userDetailApi } from "@/services/userDetailApi";
import { TaskDetail } from "@/features/tasks/TaskDrawer";
import { UserCompletion } from "./UserCompletion";
import { ProfileField } from "./ProfileField";
import { TeamMembership } from "./TeamMembership";
import { MembershipMenu } from "./MembershipMenu";
import { MembershipRemoval } from "./MembershipRemoval";
import styles from "./user-detail.module.css";

export function UserDetail({
  userId,
  scope,
}: {
  userId: string;
  scope: Scope;
}) {
  const t = useTranslations("projects");
  const auth = useTranslations("auth");
  const tasks = useTranslations("tasks");
  const common = useTranslations("common");
  const format = useFormatter();
  const [page, setPage] = useState(1);
  const [taskId, setTaskId] = useState("");
  const [editing, setEditing] = useState("");
  const [removal, setRemoval] = useState<{
    target: MembershipTarget;
    name: string;
  } | null>(null);
  const remove = (target: MembershipTarget, name: string) =>
    setRemoval({ target, name });
  const query = userDetailApi.useUserDetailQuery({ userId, page });
  const data = query.currentData ?? query.data;
  if (!data || query.isError) return <QueryState query={query} />;

  const { user, teams, projects, history } = data;
  const selected = history.items.find((row) => row.id === taskId);
  const project = scope.profile.projects.find(
    (item) => item.id === selected?.projectId,
  );
  const pair = project?.teams.find(
    (item) => item.id === selected?.currentProjectTeamId,
  );
  const dateTime = (date: string) =>
    format.dateTime(new Date(date), {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Ho_Chi_Minh",
    });

  return (
    <div className="stack">
      <Link
        className="self-start text-accent-strong hover:underline"
        href="/admin/users"
      >
        {t("users")}
      </Link>
      <section className="panel stack p-4 sm:p-5">
        <h2 className="wrap-anywhere">{user.displayName}</h2>
        <dl className={styles.facts}>
          <div>
            <dt>{t("name")}</dt>
            <dd>
              {scope.admin ? (
                <ProfileField
                  userId={userId}
                  field="displayName"
                  label={t("name")}
                  value={user.displayName}
                />
              ) : (
                user.displayName
              )}
            </dd>
          </div>
          <div>
            <dt>{auth("email")}</dt>
            <dd>
              {scope.admin ? (
                <ProfileField
                  userId={userId}
                  field="email"
                  label={auth("email")}
                  value={user.email}
                />
              ) : (
                user.email
              )}
            </dd>
          </div>
          <div>
            <dt>{t("role")}</dt>
            <dd>{auth(user.role === "ADMIN" ? "admin" : "member")}</dd>
          </div>
          <div>
            <dt>{t("accountStatus")}</dt>
            <dd>{t(user.disabledAt ? "accountDisabled" : "accountActive")}</dd>
          </div>
          {user.disabledAt && (
            <div>
              <dt>{t("disabledSince")}</dt>
              <dd>{dateTime(user.disabledAt)}</dd>
            </div>
          )}
        </dl>
      </section>
      <div className={styles.memberships}>
        <section className="panel stack p-4 sm:p-5">
          <h2>{t("teams")}</h2>
          {teams.length ? (
            <ul className={styles.entries}>
              {teams.map((team) => (
                <li key={team.id}>
                  <TeamMembership
                    team={team}
                    userId={userId}
                    admin={scope.admin}
                    editing={editing === "team:" + team.id}
                    edit={() => setEditing("team:" + team.id)}
                    finish={() => setEditing("")}
                    remove={remove}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="subtle">{common("empty")}</p>
          )}
        </section>
        <section className="panel stack p-4 sm:p-5">
          <h2>{t("projects")}</h2>
          {projects.length ? (
            <ul className={styles.entries}>
              {projects.map((membership) => (
                <li className={styles.projectEntry} key={membership.id}>
                  <div className={styles.membershipRow}>
                    <Link
                      className={styles.projectHeading}
                      href={`/projects/${membership.key}/list`}
                    >
                      <SystemAvatar avatarId={membership.avatarId} size={42} />
                      <span className={styles.projectText}>
                        <span
                          className={styles.projectName}
                          title={membership.name}
                        >
                          {membership.name}
                        </span>
                        <span className={styles.projectMeta}>
                          {membership.key}
                          {membership.preset &&
                            ` · ${t(membership.preset === "MANAGER" ? "manager" : "base")}`}
                          {membership.archivedAt && ` · ${t("archived")}`}
                        </span>
                      </span>
                    </Link>
                    {scope.admin && (
                      <MembershipMenu
                        target={{ kind: "project", id: membership.id }}
                        onRemove={() =>
                          remove(
                            { kind: "project", id: membership.id },
                            membership.name,
                          )
                        }
                      />
                    )}
                  </div>
                  {membership.teams.length > 0 && (
                    <ul className={styles.projectTeams}>
                      {membership.teams.map((team) => (
                        <li key={team.id}>
                          <TeamMembership
                            team={team}
                            userId={userId}
                            admin={scope.admin}
                            editing={editing === membership.id + ":" + team.id}
                            edit={() =>
                              setEditing(membership.id + ":" + team.id)
                            }
                            finish={() => setEditing("")}
                            remove={remove}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="subtle">{common("empty")}</p>
          )}
        </section>
      </div>
      <UserCompletion userId={userId} />
      <section className="panel stack p-4 sm:p-5">
        <h2>{t("userTaskHistory")}</h2>
        {history.items.length ? (
          <ul className={styles.entries} aria-busy={query.isFetching}>
            {history.items.map((row) => (
              <li className={styles.historyRow} key={row.id}>
                <div className="min-w-0">
                  {!row.deletedAt &&
                  scope.profile.projects.some(
                    (item) =>
                      item.id === row.projectId &&
                      item.teams.some(
                        (team) => team.id === row.currentProjectTeamId,
                      ),
                  ) ? (
                    <button
                      className="task-link"
                      onClick={() => setTaskId(row.id)}
                    >
                      <code>{row.code}</code>
                      {row.title}
                    </button>
                  ) : (
                    <span>
                      <strong>{row.code}</strong> · {row.title}
                    </span>
                  )}
                  <p className="subtle">
                    {row.projectName} · {row.teamName}
                  </p>
                </div>
                <span className={`status rounded-full! ${row.status}`}>
                  {row.deletedAt ? tasks("deleted") : tasks(row.status)}
                </span>
                <time className="subtle" dateTime={row.at}>
                  {dateTime(row.at)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="subtle">{common("empty")}</p>
        )}
        {history.meta.totalPages > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="secondary"
              disabled={page <= 1 || query.isFetching}
              onClick={() => setPage(page - 1)}
            >
              {t("previous")}
            </button>
            <span>
              {format.number(page)} / {format.number(history.meta.totalPages)}
            </span>
            <button
              className="secondary"
              disabled={page >= history.meta.totalPages || query.isFetching}
              onClick={() => setPage(page + 1)}
            >
              {t("next")}
            </button>
          </div>
        )}
      </section>
      {selected && project && pair && (
        <TaskDetail
          id={selected.id}
          close={() => setTaskId("")}
          scope={{
            ...scope,
            project,
            pair,
            projectApiPath: `/projects/${project.id}`,
            projectTeamApiPath: `/projects/${project.id}/teams/${pair.teamId}`,
          }}
        />
      )}
      {removal && (
        <MembershipRemoval
          userId={userId}
          target={removal.target}
          name={removal.name}
          close={() => setRemoval(null)}
        />
      )}
    </div>
  );
}
