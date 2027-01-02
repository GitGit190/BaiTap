"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ASSIGNEE_FIELD_ID,
  emptyValues,
  enforcedRequiredIds,
  isEmptyValue,
  lockedFieldIds,
  taskForm,
  taskValues,
  transitionForm,
  validateFieldValues,
  workflowStatusIds,
  type FieldValue,
  type TaskCard,
  type TaskConfiguration,
  type TaskForm,
} from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import { configurationApi } from "@/services/configurationApi";
import { projectsApi } from "@/services/projectsApi";
import { useWrite } from "@/hooks/useWrite";
import { ConfiguredFields } from "./ConfiguredFields";
import { Choice } from "@/components/ui/Controls";
import { typeOptions } from "./TaskTypeIcon";

type Move = { version: number; statusId: string };

/** Moves a task along its workflow. Only asks for input when the transition needs some. */
export function useTaskTransition() {
  const [selection, select] = useState<{
    task: TaskCard;
    statusId: string;
  } | null>(null);
  const [moves, setMoves] = useState<Record<string, Move | undefined>>({});
  const { write } = useWrite();
  async function move(task: TaskCard, statusId: string) {
    setMoves((old) => ({ ...old, [task.id]: { version: task.version, statusId } }));
    const moved = await write({
      url: "/tasks/" + task.id + "/transition",
      method: "PATCH",
      version: task.version,
      data: { statusId, values: {} },
    });
    if (!moved) setMoves((old) => ({ ...old, [task.id]: undefined }));
  }
  /** The status a task is moving to, until the server returns its new version. */
  function movingTo(task: TaskCard) {
    const current = moves[task.id];
    return current?.version === task.version ? current.statusId : undefined;
  }
  return {
    movingTo,
    request: (task: TaskCard, statusId: string) => {
      const edge = task.configurationTransitions?.find((item) => item.to === statusId);
      if (!edge || movingTo(task)) return;
      if (edge.requiredFieldIds.length) select({ task, statusId });
      else void move(task, statusId);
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
  form,
  projectId,
  canAssign,
}: {
  task: TaskCard;
  statusId: string;
  close: () => void;
  config: TaskConfiguration;
  form: TaskForm;
  projectId: string;
  canAssign: boolean;
}) {
  const t = useTranslations("configuration"),
    c = useTranslations("common");
  const requiredIds = task.configurationTransitions?.find((edge) => edge.to === statusId)
    ?.requiredFieldIds ?? [];
  const fullForm = transitionForm(config, form, requiredIds);
  const current = taskValues(task);
  const lockedIds = [
    ...lockedFieldIds(config, form, current, requiredIds),
    ...(canAssign ? [] : [ASSIGNEE_FIELD_ID]),
  ];
  const [values, setValues] = useState<Record<string, FieldValue>>(() => {
    const defaults = emptyValues(fullForm);
    return Object.fromEntries(
      Object.entries(defaults).map(([id, value]) => [
        id,
        current[id] ?? value,
      ]),
    );
  });
  const required = [
    ...requiredIds,
    ...enforcedRequiredIds(fullForm, current, values, requiredIds),
  ];
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { write, isLoading } = useWrite();
  const teamPath = "/projects/" + projectId + "/teams/" + task.teamId;
  const members = projectsApi.useAssigneesQuery(teamPath);
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const missing = required.filter((id) => isEmptyValue(values[id]));
        setErrors(Object.fromEntries(missing.map((id) => [id, "REQUIRED_FIELD"])));
        if (missing.length) return;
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
        form={fullForm}
        values={values}
        people={members.currentData ?? []}
        uploadPath={teamPath}
        taskId={task.id}
        requiredIds={required}
        shownIds={requiredIds}
        lockedIds={lockedIds}
        errors={errors}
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

export function TaskTypeSelector({
  task,
  projectPath,
  editable,
}: {
  task: TaskCard;
  projectPath: string;
  editable: boolean;
}) {
  const taskText = useTranslations("tasks");
  const query = configurationApi.useTaskConfigurationQuery(task.id);
  const projectId = query.currentData?.projectId;
  const project = configurationApi.useConfigurationQuery(
    "/projects/" + (projectId ?? ""),
    { skip: !projectId },
  );
  const [selection, setSelection] = useState<{
    form: TaskForm;
    values: Record<string, FieldValue>;
  } | null>(null);
  const [restart, setRestart] = useState<{ typeId: string; statusName: string }>();
  const { write, isLoading } = useWrite();
  const t = useTranslations("configuration");
  const c = useTranslations("common");
  if (!editable && task.configured)
    return <span style={{ color: task.configurationType?.color }}>
      {task.configurationType?.name ?? task.configured.typeId}
    </span>;
  if (query.error || !query.currentData || !task.configured)
    return <QueryState query={query} />;
  if (project.error || !project.currentData?.config) return <QueryState query={project} />;
  const { config } = project.currentData;
  const configured = task.configured;
  const saveType = (typeId: string, values: Record<string, FieldValue>) =>
    write(
      {
        url: "/tasks/" + task.id + "/task-type",
        method: "PATCH",
        version: task.version,
        data: { typeId, values },
      },
      () => setSelection(null),
    );
  const selectType = (id: string) => {
      const form = taskForm(config, { typeId: id });
      const defaults = emptyValues(form);
      const current = taskValues(task);
      const values = Object.fromEntries(
        Object.entries(defaults).map(([key, value]) => [
          key,
          current[key] ?? value,
        ]),
      );
      if (Object.keys(validateFieldValues(config, form, values)).length) {
        setSelection({ form, values });
        return;
      }
      void saveType(id, values);
  };
  return (
    <>
      <Choice
        label={taskText("taskType")}
        externalLabel
        value={configured.typeId}
        disabled={!editable || isLoading}
        options={typeOptions(config.types)}
        onChange={(id) => {
          const type = config.types.find((item) => item.id === id);
          if (!type || id === configured.typeId) return;
          // The new type does not use the current status, so the task starts over.
          if (!workflowStatusIds(type.workflow).includes(configured.statusId))
            setRestart({
              typeId: id,
              statusName: config.statuses.find((item) => item.id === type.workflow.initialStatusId)?.name ?? "",
            });
          else selectType(id);
        }}
      />
      {restart && (
        <Modal title={taskText("taskType")} alert close={() => setRestart(undefined)}>
          <p>{t("typeRestartsStatus", {
            from: task.configurationStatus?.name ?? "", to: restart.statusName,
          })}</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="secondary" onClick={() => setRestart(undefined)}>{c("cancel")}</button>
            <button type="button" className="primary" onClick={() => {
              setRestart(undefined);
              selectType(restart.typeId);
            }}>{t("continue")}</button>
          </div>
        </Modal>
      )}
      {selection && (
        <TaskTypeRequiredFields
          config={config}
          form={selection.form}
          values={selection.values}
          task={task}
          projectPath={projectPath}
          isLoading={isLoading}
          close={() => setSelection(null)}
          onChange={(id, value) =>
            setSelection((old) => old && {
              ...old,
              values: { ...old.values, [id]: value },
            })
          }
          save={() => saveType(selection.form.typeId, selection.values)}
        />
      )}
    </>
  );
}

function TaskTypeRequiredFields({
  config, form, values, task, projectPath, isLoading, close, onChange, save,
}: {
  config: TaskConfiguration;
  form: TaskForm;
  values: Record<string, FieldValue>;
  task: TaskCard;
  projectPath: string;
  isLoading: boolean;
  close: () => void;
  onChange: (id: string, value: FieldValue) => void;
  save: () => Promise<boolean>;
}) {
  const t = useTranslations("configuration");
  const c = useTranslations("common");
  const teamPath = projectPath + "/teams/" + task.teamId;
  const people = projectsApi.useAssigneesQuery(teamPath);
  const query = configurationApi.useTaskConfigurationQuery(task.id);
  const [invalid, setInvalid] = useState(false);
  return (
    <Modal title={t("types")} close={close}>
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        if (Object.keys(validateFieldValues(config, form, values)).length) {
          setInvalid(true);
          return;
        }
        void save();
      }}>
        <p>{form.name}</p>
        <ConfiguredFields
          config={config}
          form={form}
          values={values}
          people={people.currentData ?? []}
          uploadPath={teamPath}
          taskId={task.id}
          lockedIds={[
            ...lockedFieldIds(config, form, taskValues(task)),
            ...(query.currentData?.canAssign ? [] : [ASSIGNEE_FIELD_ID]),
          ]}
          onChange={onChange}
        />
        {invalid && <p role="alert">{t("invalid")}</p>}
        <div className="toolbar">
          <button type="button" className="secondary" onClick={close}>{c("cancel")}</button>
          <button className="primary" disabled={isLoading}>{c("save")}</button>
        </div>
      </form>
    </Modal>
  );
}
