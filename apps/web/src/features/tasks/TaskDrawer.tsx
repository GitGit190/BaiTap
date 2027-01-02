import { useRef, useState, type ReactNode } from "react";
import { AlertDialog } from "radix-ui";
import { useTranslations, useLocale } from "next-intl";
import Markdown from "react-markdown";
import { PlusIcon, TrashIcon } from "@radix-ui/react-icons";
import {
  customFieldIds,
  priority,
  builtinFields,
  DUE_DATE_FIELD_ID,
  lockedFieldIds,
  PRIORITY_FIELD_ID,
  taskValues,
  taskFields,
  type Task,
  type Permission,
} from "@colen/shared";
import type { ProjectScope } from "@/layouts/Workspace";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import { Modal } from "@/components/ui/Modal";
import { useWrite } from "@/hooks/useWrite";
import { useAppSelector } from "@/store/hooks";
import { tasksApi } from "@/services/tasksApi";
import { projectsApi } from "@/services/projectsApi";
import { RichTextEditor } from "@/components/ui/rich-text/RichTextEditor";
import { attachmentsApi } from "@/services/attachmentsApi";
import { AttachmentList } from "../configuration/AttachmentField";
import { TaskForm } from "./TaskForm";
import { Priority, PriorityIcon } from "./Priority";
import { Status } from "./Status";
import { TaskTypeSelector } from "../configuration/TaskTransition";
import { TaskFields } from "../configuration/TaskFields";
import { configurationApi } from "@/services/configurationApi";

export function useDrawer(scope: ProjectScope) {
  const [id, open] = useState("");
  const t = useTranslations("tasks");
  const close = () => open("");
  const create = scope.project.permissions.includes("CREATE_TASK") &&
    scope.project.teams.length > 0 &&
    !scope.project.archivedAt && (
      <button className="primary" onClick={() => open("new")}>
        <PlusIcon />
        {t("newTask")}
      </button>
    );
  const drawer =
    id === "new" ? (
      <Modal title={t("newTask")} close={close}>
        <TaskForm scope={scope} done={close} />
      </Modal>
    ) : id ? (
      <TaskDetail id={id} scope={scope} close={close} />
    ) : null;
  return { create, drawer, open };
}
export function TaskDetail({
  scope,
  id,
  close,
}: {
  scope: ProjectScope;
  id: string;
  close: () => void;
}) {
  const c = useTranslations("common"),
    t = useTranslations("tasks");
  const query = tasksApi.useTaskQuery(id, {
    refetchOnMountOrArgChange: true,
  });
  function closeDrawer() {
    // Moving focus out of an inline input saves it before the drawer closes.
    document.activeElement
      ?.closest("[data-task-inline-input]")
      ?.closest<HTMLElement>("[role=dialog]")
      ?.focus();
    close();
  }
  return (
    <Modal
      title={
        query.error ? t("title") : (query.currentData?.code ?? c("loading"))
      }
      drawer
      close={closeDrawer}
    >
      {query.error || !query.currentData ? (
        <QueryState query={query} />
      ) : (
        <Content
          task={query.currentData}
          scope={scope}
          close={closeDrawer}
          refreshing={query.isFetching}
        />
      )}
    </Modal>
  );
}

function DeleteTaskDialog({
  disabled,
  onDelete,
  onDeleted,
}: {
  disabled: boolean;
  onDelete: () => Promise<boolean>;
  onDeleted: () => void;
}) {
  const t = useTranslations("tasks");
  const c = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const inFlight = useRef(false);

  async function confirmDelete() {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setDeleting(true);
    try {
      if (await onDelete()) {
        setOpen(false);
        onDeleted();
      }
    } finally {
      inFlight.current = false;
      setDeleting(false);
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!inFlight.current) setOpen(next);
      }}
    >
      <AlertDialog.Trigger
        className="secondary destructive ml-auto"
        disabled={disabled}
      >
        <TrashIcon />
        {t("removeTask")}
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="scrim z-layer-overlay!" />
        <AlertDialog.Content className="modal stack" aria-busy={deleting}>
          <AlertDialog.Title className="font-semibold">
            {t("removeTask")}
          </AlertDialog.Title>
          <AlertDialog.Description>
            {t("confirmDelete")}
          </AlertDialog.Description>
          <div className="flex justify-end gap-2">
            <AlertDialog.Cancel className="secondary" disabled={deleting}>
              {c("cancel")}
            </AlertDialog.Cancel>
            <AlertDialog.Action
              className="secondary destructive"
              disabled={disabled || deleting}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? t("saving") : c("remove")}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

function InlineField({
  label,
  value,
  children,
  onSave,
  disabled,
  kind = "text",
}: {
  label: string;
  value: string;
  children: ReactNode;
  onSave: (value: string) => Promise<boolean>;
  disabled: boolean;
  kind?: "text" | "richText" | "date";
}) {
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <div className="task-inline-field">
        {children}
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          onClick={() => setEditing(true)}
        />
      </div>
    );
  }
  if (kind === "richText")
    return (
      <InlineRichText
        label={label}
        value={value}
        onSave={async (next) => {
          if (await onSave(next)) setEditing(false);
        }}
      />
    );
  const input = {
    "aria-label": label,
    "data-task-inline-input": true,
    autoFocus: true,
    defaultValue: value,
    onBlur: async (
      event: React.FocusEvent<HTMLInputElement>,
    ) => {
      if (await onSave(event.currentTarget.value)) setEditing(false);
    },
  };
  return (
    <input
      {...input}
      type={kind}
      maxLength={kind === "text" ? 255 : undefined}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

/** Saves when focus leaves the editor, including its toolbar and menus. */
function InlineRichText({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (value: string) => Promise<void>;
}) {
  const latest = useRef(value);
  const pressedInside = useRef(false);
  return (
    <div
      data-task-inline-input
      onPointerDownCapture={() => {
        // Pressing the toolbar blurs the text without leaving the editor.
        pressedInside.current = true;
        setTimeout(() => {
          pressedInside.current = false;
        }, 0);
      }}
      onBlur={(event) => {
        // Without a next element the editor is only restarting its text element.
        if (
          pressedInside.current ||
          !event.relatedTarget ||
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        void onSave(latest.current);
      }}
    >
      <RichTextEditor
        label={label}
        value={value}
        autoFocus
        onChange={(next) => {
          latest.current = next;
        }}
      />
    </div>
  );
}

const historyValue = (value: unknown) =>
  Array.isArray(value) ? value.join(", ") || "—" : String(value ?? "—");

function Content({
  scope,
  task,
  close,
  refreshing,
}: {
  scope: ProjectScope;
  task: Task;
  close: () => void;
  refreshing: boolean;
}) {
  const t = useTranslations("tasks"),
    c = useTranslations("common"),
    locale = useLocale();
  const [invalidTitle, setInvalidTitle] = useState(false);
  const [missingSummary, setMissingSummary] = useState(false);
  const { write, isLoading } = useWrite();
  const { id, version, teamId, sprintId } = task;
  const team = scope.projectApiPath + "/teams/" + teamId,
    url = "/tasks/" + id;
  const can = (key: Permission) =>
    !scope.project.archivedAt && scope.project.permissions.includes(key);
  const members = projectsApi.useAssigneesQuery(team, {
    skip: !can("ASSIGN_TASK"),
  });
  const plans = tasksApi.useSprintsQuery(team, {
    skip: sprintId === undefined,
  });
  const sprint = plans.currentData?.find((s) => s.id === sprintId);
  const locked = !!sprintId && (!sprint || sprint.state === "COMPLETED");
  const comments = tasksApi.useCommentsQuery(id),
    history = tasksApi.useHistoryQuery(id);
  const configuredHistory = configurationApi.useConfigurationHistoryQuery(id, { skip: !task.configured });
  const attachments = attachmentsApi.useTaskAttachmentsQuery(id, { skip: !task.configured });
  const configurationText = useTranslations("configuration");
  const configuration = configurationApi.useTaskConfigurationQuery(id, { skip: !task.configured }).currentData;
  const taskForm = configuration?.form;
  const lockedFields = configuration
    ? lockedFieldIds(configuration.config, configuration.form, taskValues(task))
    : [];
  // Files of the fields on the form already appear in it.
  const shownFiles = new Set(
    (taskForm ? customFieldIds(taskForm) : []).flatMap((fieldId) => {
      const value = task.configured?.values[fieldId];
      return Array.isArray(value) ? value : [];
    }),
  );
  const otherFiles = (attachments.currentData ?? []).filter((file) => !shownFiles.has(file.id));
  // History keeps the name a field had at the time.
  const historyField = (name: string) => {
    const field = builtinFields().find((item) => item.name === name);
    return field ? configurationText(field.id) : name;
  };
  const priorityName = configuration?.config.fields.find((item) => item.id === PRIORITY_FIELD_ID)?.name;
  const changedValue = (change: { attribute: string; before: unknown; after: unknown }, side: "before" | "after") => {
    const level = change.attribute === priorityName ? priority.safeParse(change[side]).data : undefined;
    return level ? t(level) : historyValue(change[side]);
  };
  const pending = useAppSelector((s) => s.changes[id]);
  const busy = !!pending || isLoading || refreshing;
  const editable = can("EDIT_TASK");
  const saveFields = (
    data: Partial<Pick<Task, "title" | "description" | "priority" | "dueDate">>,
  ) => write({ url, method: "PATCH", version, data });
  const date = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      timeZone: "Asia/Ho_Chi_Minh",
      dateStyle: "short",
      timeStyle: "short",
    });
  const targets = scope.project.teams.filter((p) => p.teamId !== teamId);
  const description = task.description && (
    <div className="markdown">
      <Markdown skipHtml disallowedElements={["img"]}>
        {task.description}
      </Markdown>
    </div>
  );
  return (
    <div className="stack detail">
      <div className="toolbar">
        <Status
          task={task}
          editable={can("CHANGE_STATUS") && !locked && !busy}
        />
        <span className="subtle">
          {pending
            ? t("saving")
            : scope.project.teams.find((p) => p.teamId === teamId)?.name}
        </span>
        {can("DELETE_TASK") && (
          <DeleteTaskDialog
            disabled={busy}
            onDelete={() => write({ url, version, method: "DELETE" })}
            onDeleted={close}
          />
        )}
      </div>
      {editable ? (
        <>
          <InlineField
            label={t("title")}
            value={task.title}
            disabled={busy}
            onSave={async (value) => {
              const parsed = taskFields.shape.title.safeParse(value);
              setInvalidTitle(!parsed.success);
              return (
                parsed.success &&
                (parsed.data === task.title ||
                  (await saveFields({ title: parsed.data })))
              );
            }}
          >
            <h2>{task.title}</h2>
          </InlineField>
          {invalidTitle && <p role="alert">{t("invalid")}</p>}
          <InlineField
            label={t("description")}
            value={task.description ?? ""}
            disabled={busy}
            kind="richText"
            onSave={async (value) => {
              const description = value.trim() || null;
              const missing =
                !!task.configured && !description && !!task.description?.trim();
              setMissingSummary(missing);
              if (missing) return false;
              return (
                description === task.description ||
                (await saveFields({ description }))
              );
            }}
          >
            {description ?? <span className="subtle">{t("description")}</span>}
          </InlineField>
          {missingSummary && (
            <p role="alert">{configurationText("fieldRequired")}</p>
          )}
        </>
      ) : (
        <>
          <h2>{task.title}</h2>
          {description}
        </>
      )}
      <dl className="facts">
        <dt>{t("assignee")}</dt>
        <dd>
          {can("ASSIGN_TASK") ? (
            <Choice
              label={t("assignee")}
              externalLabel
              disabled={busy || !members.currentData}
              value={task.assigneeId ?? "none"}
              options={[
                { label: t("unassigned"), value: "none" },
                ...(members.currentData ?? []).map((p) => ({
                  label: p.displayName,
                  value: p.id,
                })),
                ...(task.assignee && !members.currentData?.some((p) => p.id === task.assigneeId)
                  ? [{ label: task.assignee.displayName, value: task.assignee.id }]
                  : []),
              ]}
              onChange={(v) =>
                write({
                  url: url + "/assignee",
                  version,
                  method: "PATCH",
                  data: { assigneeId: v === "none" ? null : v },
                })
              }
            />
          ) : (
            (task.assignee?.displayName ?? t("unassigned"))
          )}
        </dd>
        <dt>{t("priority")}</dt>
        <dd>
          {editable ? (
            <Choice
              label={t("priority")}
              externalLabel
              value={task.priority}
              disabled={busy || lockedFields.includes(PRIORITY_FIELD_ID)}
              options={priority.options.map((value) => ({
                value,
                label: t(value),
                icon: <PriorityIcon value={value} />,
              }))}
              onChange={(value) =>
                saveFields({ priority: priority.parse(value) })
              }
            />
          ) : (
            <Priority value={task.priority} />
          )}
        </dd>
        <dt>{t("dueDate")}</dt>
        <dd>
          {editable ? (
            <InlineField
              label={t("dueDate")}
              value={task.dueDate ?? ""}
              disabled={busy || lockedFields.includes(DUE_DATE_FIELD_ID)}
              kind="date"
              onSave={async (value) => {
                const dueDate = value || null;
                return (
                  dueDate === task.dueDate || (await saveFields({ dueDate }))
                );
              }}
            >
              {task.dueDate ?? "—"}
            </InlineField>
          ) : (
            (task.dueDate ?? "—")
          )}
        </dd>
        {sprintId !== undefined && (
          <>
            <dt>{t("sprint")}</dt>
            <dd>
              {can("MANAGE_SPRINT_TASKS") && !locked ? (
                <Choice
                  label={t("sprint")}
                  value={sprintId ?? "none"}
                  disabled={!!pending || isLoading}
                  options={[
                    { label: t("backlog"), value: "none" },
                    ...(plans.currentData ?? [])
                      .filter((s) => s.state !== "COMPLETED")
                      .map((s) => ({ value: s.id, label: s.name })),
                  ]}
                  onChange={(v) =>
                    write({
                      url: url + "/sprint",
                      method: "PATCH",
                      version,
                      data: { sprintId: v === "none" ? null : v },
                    })
                  }
                />
              ) : sprintId ? (
                (sprint?.name ?? "…")
              ) : (
                t("backlog")
              )}
            </dd>
          </>
        )}
        <dt>{t("reporter")}</dt>
        <dd>
          {task.reporter.displayName} · {date(task.createdAt)}
        </dd>
        {task.configured && (
          <>
            <dt>{t("taskType")}</dt>
            <dd>
              <TaskTypeSelector
                task={task}
                projectPath={scope.projectApiPath}
                editable={editable && !locked && !busy}
              />
            </dd>
          </>
        )}
      </dl>
      {can("MOVE_TASK") &&
        !locked &&
        targets.length > 0 &&
        (!sprintId || can("MANAGE_SPRINT_TASKS")) && (
          <Choice
            label={t("move")}
            value=""
            disabled={isLoading || !!pending}
            options={targets.map((p) => ({ value: p.teamId, label: p.name }))}
            onChange={(targetTeamId) => {
              if (confirm(t("confirmMove")))
                void write(
                  {
                    url: url + "/move",
                    version,
                    method: "POST",
                    data: { targetTeamId },
                  },
                  close,
                );
            }}
          />
        )}
      {task.configured && (
        <TaskFields
          key={task.configured.typeId}
          task={task}
          teamPath={team}
          editable={editable}
          busy={busy}
        />
      )}
      {otherFiles.length > 0 && (
        <section>
          <h3>{configurationText("attachments")}</h3>
          <AttachmentList files={otherFiles} />
        </section>
      )}
      <h3>{t("comments")}</h3>
      {comments.error || !comments.currentData ? (
        <QueryState query={comments} />
      ) : (
        comments.currentData.map((m) => (
          <article key={m.id}>
            <div className="toolbar">
              <strong>{m.author.displayName}</strong>
              <span className="subtle">{date(m.createdAt)}</span>
              {can("DELETE_OTHER_COMMENT") && (
                <button
                  className="icon-button destructive"
                  aria-label={t("removeComment")}
                  onClick={() => {
                    if (confirm(c("confirm")))
                      void write({
                        url: url + "/comments/" + m.id,
                        method: "DELETE",
                      });
                  }}
                >
                  <TrashIcon />
                </button>
              )}
            </div>
            <p className="whitespace-pre-wrap">{m.body}</p>
          </article>
        ))
      )}
      {can("ADD_COMMENT") && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              body = String(new FormData(form).get("body")).trim();
            if (body)
              void write(
                { url: url + "/comments", method: "POST", data: { body } },
                () => form.reset(),
              );
          }}
        >
          <textarea name="body" aria-label={t("comments")} required />
          <button className="primary self-end" disabled={isLoading}>
            {t("add")}
          </button>
        </form>
      )}
      <h3>{task.configured ? configurationText("history") : t("history")}</h3>
      {task.configured && (configuredHistory.error || !configuredHistory.currentData ? <QueryState query={configuredHistory} /> :
        configuredHistory.currentData.map((event, index) => <div className="toolbar" key={index}>
          {event.actor} · {date(event.at)} · {event.kind === "status" ? t("status") : event.kind === "configuration" ? configurationText(event.change.attribute === "type" ? "types" : "revision") : historyField(event.change.attribute)} · {changedValue(event.change, "before")} → {changedValue(event.change, "after")}
        </div>))}
      {history.error || !history.currentData ? (
        <QueryState query={history} />
      ) : (
        history.currentData.filter((m) => !task.configured || !configuredHistory.currentData?.some((event) => event.kind === "status" && event.at === m.at)).map((m, i) => (
          <div className="toolbar" key={i}>
            {m.actor.displayName}
            <span className="subtle">{date(m.at)}</span>
            {m.from && t(m.from) + " → "}
            {t(m.to)}
          </div>
        ))
      )}
    </div>
  );
}
