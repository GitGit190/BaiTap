import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "@/components/ui/Controls";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
import { Modal } from "@/components/ui/Modal";
import { projectsApi, type DirectoryTeam } from "@/services/projectsApi";
import styles from "./team-directory.module.css";

export type MembershipAction = "add" | "remove";

export function TeamMembershipDialog({
  team,
  action,
  close,
}: {
  team: DirectoryTeam;
  action: MembershipAction;
  close: () => void;
}) {
  const t = useTranslations("projects");
  const c = useTranslations("common");
  const users = projectsApi.useUsersQuery();
  const [save, { isLoading, error }] = projectsApi.useManageMutation();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const adding = action === "add";
  const label = t(adding ? "addMember" : "removeTeamMember");
  const members = new Set(team.members.map(({ userId }) => userId));
  const candidates = (users.currentData ?? []).filter((user) =>
    adding ? !members.has(user.id) && !user.disabledAt : members.has(user.id),
  );
  const term = search.trim().toLowerCase();
  const visible = candidates.filter(
    ({ displayName, email }) =>
      displayName.toLowerCase().includes(term) ||
      email.toLowerCase().includes(term),
  );
  const userIds = candidates
    .filter(({ id }) => selected.has(id))
    .map(({ id }) => id);

  return (
    <Modal
      title={label}
      close={() => {
        if (!isLoading) close();
      }}
    >
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!userIds.length || isLoading || users.isError) return;
          const result = await save({
            url: "/teams/" + team.id + "/members",
            method: "POST",
            data: { action, userIds },
          });
          if (!result.error) close();
        }}
      >
        <p className="inline-flex items-center gap-2">
          <SystemAvatar avatarId={team.avatarId} size={28} />
          {team.name}
        </p>
        <input
          type="search"
          aria-label={t("searchUsers")}
          placeholder={t("searchUsers")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {users.isError ? (
          <div role="alert">
            {c("offline")}{" "}
            <button
              type="button"
              className="secondary"
              onClick={() => void users.refetch()}
            >
              {c("retry")}
            </button>
          </div>
        ) : !users.currentData ? (
          <p role="status">{c("loading")}</p>
        ) : visible.length ? (
          <ul className={styles.memberChoices}>
            {visible.map(({ id, displayName, email }) => (
              <li key={id}>
                <Check
                  label={displayName + " · " + email}
                  checked={selected.has(id)}
                  disabled={isLoading}
                  onChange={(checked) =>
                    setSelected((current) => {
                      const next = new Set(current);
                      if (checked) next.add(id);
                      else next.delete(id);
                      return next;
                    })
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            {t(
              term
                ? "noUsersFound"
                : adding
                  ? "noEligibleTeamMembers"
                  : "noTeamMembers",
            )}
          </p>
        )}
        <p className="subtle" role="status">
          {t("selectedTeamMembers", { count: userIds.length })}
        </p>
        {error && (
          <p role="alert">
            {t(
              "code" in error && error.code === "MEMBER_IN_PROJECT"
                ? "bulkMemberInProject"
                : "retry",
            )}
          </p>
        )}
        <div className={styles.memberActions}>
          <button
            type="button"
            className="secondary"
            disabled={isLoading}
            onClick={close}
          >
            {c("cancel")}
          </button>
          <button
            type="submit"
            className={adding ? "primary" : "secondary destructive"}
            disabled={!userIds.length || isLoading || users.isError}
          >
            {isLoading ? c("loading") : label}
          </button>
        </div>
      </form>
    </Modal>
  );
}
