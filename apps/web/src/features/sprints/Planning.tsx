import { useState, type ComponentProps } from "react";
import { SprintDetail } from "./SprintDetail";
import { Choice } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { useTranslations } from "next-intl";
import type { Sprint } from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { Editor } from "@/features/projects/Editor";
import { useWrite } from "@/hooks/useWrite";
import { QueryState } from "@/components/ui/QueryState";
import { PlusIcon, TimerIcon } from "@radix-ui/react-icons";
import { EmptyState } from "@/components/ui/EmptyState";
import { Reports } from "./Reports";
import { ReorderButtons, SprintCard } from "./SprintCard";
import { StartSprintButton } from "./StartSprintButton";

function sprintEditor(
  url: string,
  t: ReturnType<typeof useTranslations<"sprints">>,
  c: ReturnType<typeof useTranslations<"common">>,
  sprint?: Sprint,
): Omit<ComponentProps<typeof Editor>, "close"> {
  return {
    title: sprint ? c("edit") : t("create"),
    fields: [
      { name: "name", label: t("name"), value: sprint?.name },
      {
        name: "plannedStart",
        type: "date",
        label: t("startDate"),
        value: sprint?.plannedStart,
      },
      {
        name: "plannedEnd",
        type: "date",
        label: t("endDate"),
        value: sprint?.plannedEnd,
      },
    ],
    request: {
      url: sprint ? url + "/" + sprint.id : url,
      method: sprint ? "PATCH" : "POST",
      version: sprint?.version,
    },
  };
}

export function ProjectSprints(scope: ProjectScope) {
  const { project, projectApiPath } = scope;
  const t = useTranslations("sprints");
  const c = useTranslations("common");
  const p = useTranslations("projects");
  const [filter, setFilter] = useState("all");
  const [creating, setCreating] = useState(false);
  const [createTeam, setCreateTeam] = useState("");
  const query = tasksApi.useProjectSprintsQuery(projectApiPath);
  const options = project.teams.map((team) => ({
    value: team.teamId,
    label: team.name,
    avatarId: team.avatarId,
  }));
  const selected = project.teams.find((team) => team.teamId === filter);
  const chosen = project.teams.find((team) => team.teamId === createTeam);
  const visible = (query.currentData ?? []).filter(
    (sprint) => !selected || sprint.projectTeamId === selected.id,
  );
  const pathFor = (teamId: string) => `${projectApiPath}/teams/${teamId}`;
  return (
    <div className="stack gap-6!">
      <div className="team-toolbar">
        <Choice
          label={p("team")}
          value={selected?.teamId ?? "all"}
          options={[{ value: "all", label: p("all") }, ...options]}
          onChange={setFilter}
        />
        {!project.archivedAt && !!options.length && (
          <button
            className="primary"
            onClick={() => {
              setCreateTeam(selected?.teamId ?? "");
              setCreating(true);
            }}
          >
            <PlusIcon />
            {t("create")}
          </button>
        )}
      </div>
      {query.error || !query.currentData ? (
        <QueryState query={query} view="rows" />
      ) : (
        <>
          {!visible.length && (
            <EmptyState icon={TimerIcon}>{t("none")}</EmptyState>
          )}
          {project.teams.map((pair) => {
            const sprints = visible.filter(
              (sprint) => sprint.projectTeamId === pair.id,
            );
            return sprints.length ? (
              <Sprints
                key={pair.id}
                projectWide
                scope={{
                  ...scope,
                  pair,
                  projectTeamApiPath: pathFor(pair.teamId),
                }}
                sprints={sprints}
              />
            ) : null;
          })}
        </>
      )}
      {creating &&
        !project.archivedAt &&
        (chosen ? (
          <Editor
            {...sprintEditor(pathFor(chosen.teamId) + "/sprints", t, c)}
            note={chosen.name}
            close={() => setCreating(false)}
          />
        ) : (
          <Modal title={t("create")} close={() => setCreating(false)}>
            <Choice
              label={p("team")}
              value=""
              options={options}
              onChange={setCreateTeam}
            />
          </Modal>
        ))}
    </div>
  );
}

export function Planning(scope: ProjectScope) {
  const query = tasksApi.useSprintsQuery(scope.projectTeamApiPath, {
    refetchOnMountOrArgChange: true,
  });
  if (query.error || !query.currentData)
    return (
      <>
        <div className="team-toolbar">{scope.teamSelector}</div>
        <QueryState
          query={query}
          view={scope.activeSection === "reports" ? "reports" : "rows"}
        />
      </>
    );
  if (scope.activeSection === "reports")
    return <Reports scope={scope} sprints={query.currentData} />;
  return <Sprints scope={scope} sprints={query.currentData} />;
}
function Sprints({
  scope,
  sprints,
  projectWide = false,
}: {
  scope: ProjectScope;
  sprints: Sprint[];
  projectWide?: boolean;
}) {
  const { admin, projectTeamApiPath, project } = scope;
  const t = useTranslations("sprints"),
    c = useTranslations("common");
  const url = projectTeamApiPath + "/sprints";
  const [edit, setEdit] =
    useState<Omit<ComponentProps<typeof Editor>, "close">>();
  const [selectedSprintId, selectSprint] = useState<string>();
  const selectedSprint = sprints.find(
    (sprint) => sprint.id === selectedSprintId,
  );
  const { write, isLoading } = useWrite();
  const planned = sprints.filter((s) => s.state === "PLANNED");
  const active = sprints.find((s) => s.state === "ACTIVE");
  const summary = tasksApi.useReportQuery(url + "/" + active?.id, {
    skip: !active || !admin,
  });
  const manage = admin && !project.archivedAt;
  const form = (s?: Sprint) => setEdit(sprintEditor(url, t, c, s));
  const progress = summary.currentData?.progress;
  return (
    <div className="stack gap-related!">
      {!projectWide && (
        <div className="team-toolbar mb-2">
          {scope.teamSelector}
          {manage && (
            <button className="primary" onClick={() => form()}>
              <PlusIcon />
              {t("create")}
            </button>
          )}
        </div>
      )}
      {!sprints.length && <EmptyState icon={TimerIcon}>{t("none")}</EmptyState>}
      {[
        ...sprints.filter((s) => s.state === "ACTIVE"),
        ...planned,
        ...sprints.filter((s) => s.state === "COMPLETED"),
      ].map((s) => {
        const index = planned.indexOf(s),
          endpoint = url + "/" + s.id;
        const reorder = (position: number) =>
          write({
            url: endpoint,
            version: s.version,
            method: "PATCH",
            data: { position },
          });
        return (
          <SprintCard
            key={s.id}
            scope={scope}
            sprint={s}
            onOpen={
              project.permissions.includes("VIEW_TASK") && scope.pair
                ? () => selectSprint(s.id)
                : undefined
            }
            actions={
              !manage ? undefined : s.state === "PLANNED" ? (
                <>
                  <ReorderButtons
                    index={index}
                    count={planned.length}
                    disabled={isLoading}
                    onMove={reorder}
                  />
                  <StartSprintButton
                    activeName={active?.name}
                    pending={isLoading}
                    onStart={() =>
                      write({
                        url: endpoint + "/start",
                        method: "POST",
                        version: s.version,
                      })
                    }
                  />
                </>
              ) : s.state === "ACTIVE" ? (
                <button
                  className="secondary"
                  disabled={!progress || !!summary.error || summary.isFetching}
                  onClick={() => {
                    if (progress)
                      setEdit({
                        title: t("complete"),
                        note: t("confirm", {
                          done: progress.done,
                          rest: progress.total - progress.done,
                        }),
                        fields: [],
                        request: {
                          url: endpoint + "/complete",
                          method: "POST",
                          version: s.version,
                        },
                      });
                  }}
                >
                  {t("complete")}
                </button>
              ) : undefined
            }
          />
        );
      })}
      {edit && <Editor {...edit} close={() => setEdit(undefined)} />}
      {selectedSprint && (
        <Modal
          drawer
          title={selectedSprint.name}
          close={() => selectSprint(undefined)}
        >
          <SprintDetail {...scope} sprintId={selectedSprint.id} embedded />
        </Modal>
      )}
    </div>
  );
}
