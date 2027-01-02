import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { status, type TaskCard } from "@colen/shared";
import { tasksApi } from "@/services/tasksApi";
import { useAppSelector } from "@/store/hooks";
import { Choice } from "@/components/ui/Controls";
import { visibleStatus } from "./changes";
import { useTaskTransition } from "../configuration/TaskTransition";
export function useStatusChange() {
  const t = useTranslations("tasks"),
    p = useTranslations("projects");
  const [change] = tasksApi.useChangeStatusMutation();
  const pending = useAppSelector((s) => s.changes);
  return async (task: TaskCard, value: string) => {
    if (pending[task.id] || task.status === value) return;
    const result = await change({
      id: task.id,
      status: status.parse(value),
      version: task.version,
    });
    if (result.error)
      toast.error(
        "status" in result.error && result.error.status === 412
          ? p("conflict")
          : t("failed", { code: task.code }),
      );
  };
}
/** Read-only status with a color dot, so the label keeps full text contrast. */
export function StatusPill({ task }: { task: TaskCard }) {
  const t = useTranslations("tasks");
  const pending = useAppSelector((s) => s.changes);
  const value = visibleStatus(task, pending);
  return (
    <span className={`status-pill ${value}`}>
      <span
        aria-hidden
        className="status-pill-dot"
        style={{ backgroundColor: task.configurationStatus?.color }}
      />
      <span className="truncate">
        {task.configurationStatus?.name ?? t(value)}
      </span>
    </span>
  );
}
export function Status({
  task,
  editable = false,
}: {
  task: TaskCard;
  editable?: boolean;
}) {
  if (task.configured) return <ConfiguredStatus task={task} editable={editable} />;
  return <LegacyStatus task={task} editable={editable} />;
}
function ConfiguredStatus({ task, editable }: { task: TaskCard; editable: boolean }) {
  const t = useTranslations("tasks");
  const { request, dialog } = useTaskTransition();
  return <div className="stack">
    {editable ? <Choice label={t("status")} value={task.configured!.statusId}
      options={[{ value: task.configured!.statusId, label: task.configurationStatus?.name ?? "" },
        ...(task.configurationTransitions ?? []).map((e) => ({ value: e.to, label: e.name }))]}
      onChange={(value) => request(task, value)} /> :
      <span className="status" style={{ color: task.configurationStatus?.color }}>{task.configurationStatus?.name}</span>}
    {dialog}
  </div>;
}
function LegacyStatus({ task, editable = false }: { task: TaskCard; editable?: boolean }) {
  const t = useTranslations("tasks"),
    change = useStatusChange();
  const pending = useAppSelector((s) => s.changes);
  const value = visibleStatus(task, pending);
  return (
    <span className={ value}>
      {editable ? (
        <div className="flex gap-4 items-center">
          <h3>{t("status")}</h3>
          <Choice
            label=""
            disabled={!!pending[task.id]}
            value={value}
            options={status.options.map((v) => ({ label: t(v), value: v }))}
            onChange={(v) => change(task, v)}
          />
        </div>
      ) : (
        t(value)
      )}
    </span>
  );
}
