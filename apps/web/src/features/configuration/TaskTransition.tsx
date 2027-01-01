"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  formDefaults,
  transitionFormType,
  type FieldValue,
  type TaskCard,
  type TaskConfiguration,
  type ConfigTaskType,
} from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import { configurationApi } from "@/services/configurationApi";
import { projectsApi } from "@/services/projectsApi";
import { useWrite } from "@/hooks/useWrite";
import { ConfiguredFields } from "./ConfiguredFields";
import { Choice } from "@/components/ui/Controls";

export function useTaskTransition() {
  const [selection, select] = useState<{
    task: TaskCard;
    statusId: string;
  } | null>(null);
  return {
    request: (task: TaskCard, statusId: string) => {
      if (task.configurationTransitions?.some((edge) => edge.to === statusId))
        select({ task, statusId });
    },
    dialog: selection && (
      <TaskTransitionDialog {...selection} close={() => select(null)} />
    ),
  };
}
function TaskTransitionDialog({
  task,
  statusId,
  close,
}: {
  task: TaskCard;
  statusId: string;
  close: () => void;
}) {
  const t = useTranslations("configuration");
  const query = configurationApi.useTaskConfigurationQuery(task.id);
  return (
    <Modal title={t("transitionAction")} close={close}>
      {query.error || !query.currentData ? (
        <QueryState query={query} />
      ) : (
        <TransitionForm
          task={task}
          statusId={statusId}
          close={close}
          {...query.currentData}
        />
      )}
    </Modal>
  );
}
function TransitionForm({
  task,
  statusId,
  close,
  config,
  type,
  projectId,
}: {
  task: TaskCard;
  statusId: string;
  close: () => void;
  config: TaskConfiguration;
  type: ConfigTaskType;
  projectId: string;
}) {
  const t = useTranslations("configuration"),
    c = useTranslations("common");
  const requiredIds = task.configurationTransitions?.find((edge) => edge.to === statusId)
    ?.requiredFieldIds ?? [];
  const formType = transitionFormType(type, requiredIds);
  const [values, setValues] = useState<Record<string, FieldValue>>(() => {
    const defaults = formDefaults(config, formType);
    return Object.fromEntries(
      Object.entries(defaults).map(([id, value]) => [
        id,
        task.configured?.values[id] ?? value,
      ]),
    );
  });
  const { write, isLoading } = useWrite();
  const members = projectsApi.useAssigneesQuery(
    "/projects/" + projectId + "/teams/" + task.teamId,
  );
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void write(
          {
            url: "/tasks/" + task.id + "/transition",
            method: "PATCH",
            version: task.version,
            data: { statusId, values },
          },
          close,
        );
      }}
    >
      <p>
        {task.configurationStatus?.name} →{" "}
        {config.statuses.find((s) => s.id === statusId)?.name}
      </p>
      <ConfiguredFields
        config={config}
        type={formType}
        values={values}
        people={members.currentData ?? []}
        requiredIds={requiredIds}
        onChange={(id, value) => setValues((old) => ({ ...old, [id]: value }))}
      />
      <div className="toolbar">
        <button type="button" className="secondary" onClick={close}>
          {c("cancel")}
        </button>
        <button className="primary" disabled={isLoading}>
          {t("transitionAction")}
        </button>
      </div>
    </form>
  );
}

export function ConfiguredTaskFields({
  task,
  projectPath,
  editable,
}: {
  task: TaskCard;
  projectPath: string;
  editable: boolean;
}) {
  const t = useTranslations("configuration"),
    c = useTranslations("common");
  const query = configurationApi.useTaskConfigurationQuery(task.id);
  const project = configurationApi.useConfigurationQuery(projectPath);
  const people = projectsApi.useAssigneesQuery(
    projectPath + "/teams/" + task.teamId,
  );
  const [editing, setEditing] = useState(false);
  const [typeId, setTypeId] = useState("");
  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const { write, isLoading } = useWrite();
  if (query.error || !query.currentData || !task.configured)
    return <QueryState query={query} />;
  if (project.error || !project.currentData?.config) return <QueryState query={project} />;
  const projectTypes = project.currentData.config.types;
  const { config } = query.currentData;
  const type =
    config.types.find((item) => item.id === typeId) ?? query.currentData.type;
  const defaults = formDefaults(config, type);
  const current = Object.fromEntries(
    Object.entries(defaults).map(([id, value]) => [
      id,
      task.configured?.values[id] ?? value,
    ]),
  );
  return (
    <section className="stack">
      <h3>{t("customValues")}</h3>
      {editing && (
        <Choice
          label={t("types")}
          value={type.id}
          options={projectTypes
            .map((item) => ({
              value: item.id,
              label: item.name,
              textColor: item.color,
            }))}
          onChange={(id) => {
            const next = projectTypes.find((item) => item.id === id)!;
            const defaults = formDefaults(config, next);
            setValues(
              Object.fromEntries(
                Object.entries(defaults).map(([key, value]) => [
                  key,
                  values[key] ?? task.configured!.values[key] ?? value,
                ]),
              ),
            );
            setTypeId(id);
          }}
        />
      )}
      <ConfiguredFields
        config={config}
        type={type}
        values={editing ? values : current}
        people={people.currentData ?? []}
        disabled={!editing}
        onChange={(id, value) => setValues((old) => ({ ...old, [id]: value }))}
      />
      {editable &&
        (editing ? (
          <div className="toolbar">
            <button className="secondary" onClick={() => setEditing(false)}>
              {c("cancel")}
            </button>
            <button
              className="primary"
              disabled={isLoading}
              onClick={() =>
                void write(
                  {
                    url:
                      "/tasks/" +
                      task.id +
                      (type.id === task.configured!.typeId
                        ? "/configured-values"
                        : "/task-type"),
                    method: "PATCH",
                    version: task.version,
                    data:
                      type.id === task.configured!.typeId
                        ? values
                        : { typeId: type.id, values },
                  },
                  () => setEditing(false),
                )
              }
            >
              {c("save")}
            </button>
          </div>
        ) : (
          <button
            className="secondary"
            onClick={() => {
              setValues(current);
              setTypeId(task.configured!.typeId);
              setEditing(true);
            }}
          >
            {c("edit")}
          </button>
        ))}
    </section>
  );
}
