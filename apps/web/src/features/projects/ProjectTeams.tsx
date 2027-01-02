import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
import { Check } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import { SearchBox } from "@/components/ui/SearchBox";
import type { ProjectScope } from "@/layouts/Workspace";
import { normalizeSearchText } from "@/lib/searchText";
import { projectsApi } from "@/services/projectsApi";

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
  const term = normalizeSearchText(search.trim());
  const available = (groups.currentData ?? []).filter(
    (group) => !linked.has(group.id) && normalizeSearchText(group.name).includes(term),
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
