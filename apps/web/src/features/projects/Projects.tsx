import { useMemo, useState, type ComponentProps } from "react";
import { PlusIcon } from "@radix-ui/react-icons";
import { useTranslations } from "next-intl";
import type { TaskCard } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import type { Scope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { EditProjectTeams } from "./EditProjectTeams";
import { Editor } from "./Editor";
import { ProjectCard } from "./ProjectCard";
import {
  AdminProjectTaskOverview,
  ProjectTaskOverview,
} from "./ProjectTaskOverview";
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
