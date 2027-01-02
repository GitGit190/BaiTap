import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { presets, type Permission, type User } from "@colen/shared";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
import { Check, Choice } from "@/components/ui/Controls";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import { SearchBox } from "@/components/ui/SearchBox";
import type { ProjectScope } from "@/layouts/Workspace";
import { normalizeSearchText } from "@/lib/searchText";
import { projectsApi, type Member } from "@/services/projectsApi";
import { PermissionFields } from "./PermissionFields";

export function AddProjectMembersDialog({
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
    c = useTranslations("common");
  const [teamId, setTeamId] = useState("");
  const isAllTeam = teamId === "all";
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [preset, setPreset] = useState<Member["preset"]>("BASE_MEMBER");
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
  const term = normalizeSearchText(search.trim());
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
      normalizeSearchText(`${user.displayName} ${user.email}`).includes(term),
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
            <PermissionFields
              preset={preset}
              permissions={keys}
              note={t("roleOnlyForNewProjectMembers")}
              onChange={(nextPreset, nextKeys) => {
                setPreset(nextPreset);
                setKeys(nextKeys);
              }}
            />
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
