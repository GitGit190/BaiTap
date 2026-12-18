import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Project, Team } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { projectsApi } from "@/services/projectsApi";

export function EditProjectTeams({ project }: { project: Project }) {
  const t = useTranslations("projects");
  const c = useTranslations("common");
  const directory = projectsApi.useTeamsQuery(undefined, {
    skip: !!project.archivedAt,
  });
  const [manage, { isLoading }] = projectsApi.useManageMutation();
  const [selectedId, select] = useState("");
  const [addedTeams, setAddedTeams] = useState<Team[]>([]);
  const [failed, setFailed] = useState(false);
  const linked = new Map(addedTeams.map((team) => [team.id, team.name]));
  for (const team of project.teams) linked.set(team.teamId, team.name);
  const available = (directory.currentData ?? []).filter(
    (team) => !linked.has(team.id),
  );
  const selected = available.find((team) => team.id === selectedId);

  async function attach() {
    if (!selected || isLoading || project.archivedAt) return;
    setFailed(false);
    const result = await manage({
      method: "POST",
      url: `/projects/${project.id}/teams`,
      data: { teamId: selected.id },
    });
    const alreadyLinked =
      result.error &&
      "code" in result.error &&
      result.error.code === "TEAM_ALREADY_LINKED";
    if (result.error && !alreadyLinked) {
      setFailed(true);
      toast.error(t("attachTeamFailed"));
      return;
    }
    setAddedTeams((teams) => [...teams, selected]);
    select("");
    toast.success(
      t(alreadyLinked ? "teamAlreadyAttached" : "teamAttached", {
        team: selected.name,
      }),
    );
  }

  return (
    <section className="stack border-t border-(--border-subtle) pt-3">
      <h2>{t("attachedTeams")}</h2>
      {linked.size ? (
        <ul className="flex flex-wrap gap-2" aria-label={t("attachedTeams")}>
          {Array.from(linked, ([id, name]) => (
            <li
              key={id}
              className="rounded-(--radius-control) bg-(--surface-hover) px-2 py-1"
            >
              {name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="subtle">{t("noAttachedTeams")}</p>
      )}
      {project.archivedAt ? (
        <p className="subtle">{t("archiveHint")}</p>
      ) : directory.isError ? (
        <div role="alert" className="row">
          <span>{c("offline")}</span>
          <button
            type="button"
            className="secondary"
            onClick={() => directory.refetch()}
          >
            {c("retry")}
          </button>
        </div>
      ) : !directory.currentData ? (
        <p role="status">{c("loading")}</p>
      ) : available.length ? (
        <>
          <p className="subtle">{t("attachTeamHint")}</p>
          <div className="row">
            <Choice
              label={t("team")}
              value={selected?.id ?? ""}
              options={available.map((team) => ({
                value: team.id,
                label: team.name,
              }))}
              onChange={(id) => {
                select(id);
                setFailed(false);
              }}
              disabled={isLoading}
            />
            <button
              type="button"
              className="secondary"
              disabled={isLoading || !selected}
              onClick={attach}
            >
              {t("attach")}
            </button>
          </div>
          {failed && <p role="alert">{t("attachTeamFailed")}</p>}
        </>
      ) : (
        <p className="subtle">{t("noAvailableTeams")}</p>
      )}
    </section>
  );
}
