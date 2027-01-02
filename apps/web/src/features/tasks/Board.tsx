import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  DndContext,
  useDraggable,
  useDroppable,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragOverlay,
  pointerWithin,
} from "@dnd-kit/core";
import { CalendarIcon } from "@radix-ui/react-icons";
import { status, type TaskCard, type Sprint, type Person, type ConfigStatus } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { projectsApi } from "@/services/projectsApi";
import { useAppSelector } from "@/store/hooks";
import { distance, visibleStatus } from "./changes";
import { Priority } from "./Priority";
import { useStatusChange } from "./Status";
import { useDrawer } from "./TaskDrawer";
import { Progress } from "../sprints/Reports";
import "./board.css";
import { configurationApi } from "@/services/configurationApi";
import { useTaskTransition } from "../configuration/TaskTransition";
import { TaskTypeIcon } from "../configuration/TaskTypeIcon";
export function Board(scope: ProjectScope) {
  const { projectTeamApiPath, project } = scope,
    t = useTranslations("tasks");
  const { create, drawer, open } = useDrawer(scope);
  const [filter, setFilter] = useState("all");
  const result = tasksApi.useBoardQuery(projectTeamApiPath, {
    refetchOnMountOrArgChange: true,
  });
  const members = projectsApi.useAssigneesQuery(projectTeamApiPath);
  const configuration = configurationApi.useConfigurationQuery(scope.projectApiPath);
  if (result.error || !result.currentData)
    return (
      <>
        <div className="team-toolbar">{scope.teamSelector}</div>
        <QueryState query={result} view="board" />
      </>
    );
  const { tasks, sprints } = result.currentData;
  const active = sprints?.find((s) => s.state === "ACTIVE");
  const rows = tasks.filter(
    (r) => filter === "all" || (r.sprintId ?? "backlog") === filter,
  );
  return (
    <>
      <div className="toolbar board-toolbar">
        {sprints && (
          <Choice
            label={t("sprint")}
            value={filter}
            options={[
              { value: "all", label: t("all") },
              { value: "backlog", label: t("backlog") },
              ...sprints.map((s) => ({
                value: s.id,
                label: t(s.state) + " · " + s.name,
              })),
            ]}
            onChange={setFilter}
          />
        )}
        {scope.teamSelector}
        <span className="subtle">{t("count", { n: rows.length })}</span>

        {create}
        {active && project.permissions.includes("VIEW_REPORT") && (
          <Progress scope={scope} sprint={active} />
        )}
      </div>
      <BoardGrid
        rows={rows}
        statuses={configuration.currentData?.config?.statuses}
        ticketProps={(task) => ({
          open,
          sprints,
          active,
          editable:
            !project.archivedAt &&
            project.permissions.includes("CHANGE_STATUS"),
          person: task.assignee ?? members.currentData?.find((p) => p.id === task.assigneeId),
        })}
      />
      {drawer}
    </>
  );
}
type Transition = NonNullable<TaskCard["configurationTransitions"]>[number];

export function BoardGrid<T extends TaskCard>({
  rows,
  ticketProps,
  statuses,
}: {
  rows: T[];
  statuses?: ConfigStatus[];
  ticketProps: (
    task: T,
  ) => Omit<React.ComponentProps<typeof Ticket>, "task" | "moving">;
}) {
  const [drag, setDrag] = useState<TaskCard>();
  const pending = useAppSelector((s) => s.changes);
  const change = useStatusChange();
  const transition = useTaskTransition();
  // Lanes follow the project configuration when there is one. Tasks still on a
  // removed status keep a lane of their own so that they never disappear.
  const lanes = statuses
    ? [
        ...new Set([
          ...statuses.map((s) => s.id),
          ...rows.flatMap((task) => task.configured?.statusId ?? []),
        ]),
      ]
    : status.options;
  const laneOfTransition = (edge: Transition) =>
    statuses ? edge.to : edge.status;
  const tasksByLane = new Map<string, T[]>();
  for (const task of rows) {
    const lane =
      (statuses && (transition.movingTo(task) ?? task.configured?.statusId)) ??
      visibleStatus(task, pending);
    const group = tasksByLane.get(lane);
    if (group) group.push(task);
    else tasksByLane.set(lane, [task]);
  }
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 6 },
    }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) =>
        setDrag(rows.find((r) => r.id === active.id))
      }
      onDragCancel={() => setDrag(undefined)}
      onDragEnd={({ active, over }) => {
        const moved = rows.find((task) => task.id === active.id);
        if (moved && over) {
          if (moved.configured) {
            const matches =
              moved.configurationTransitions?.filter(
                (edge) => laneOfTransition(edge) === String(over.id),
              ) ?? [];
            if (matches.length === 1) transition.request(moved, matches[0].to);
          } else void change(moved, String(over.id));
        }
        setDrag(undefined);
      }}
    >
      <div className="board">
        {lanes.map((value) => {
          const configuredStatus =
            statuses?.find((s) => s.id === value) ??
            rows.find((task) => task.configurationStatus?.id === value)
              ?.configurationStatus;
          const valid = !!drag?.configurationTransitions?.some(
            (edge) => laneOfTransition(edge) === value,
          );
          const group = tasksByLane.get(value) ?? [];
          return (
            <Lane
              key={value}
              value={value}
              count={group.length}
              label={configuredStatus?.name}
              valid={valid}
              muted={!!drag?.configured && !valid && (statuses ? drag.configured.statusId : drag.status) !== value}
              disabled={!!drag?.configured && !valid}
            >
              {group.map((task) => (
                <Ticket key={task.id} task={task} moving={!!transition.movingTo(task)} {...ticketProps(task)} />
              ))}
            </Lane>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null} style={{ zIndex: "var(--z-index-layer-drag)" }}>
        {drag && (
          <div className="panel ticket floating">
            <div className="ticket-head">
              <TicketIdentity task={drag} />
            </div>
            {drag.title}
          </div>
        )}
      </DragOverlay>
      {transition.dialog}
    </DndContext>
  );
}
function Lane({
  value,
  count,
  children,
  label,
  valid,
  muted,
  disabled,
}: {
  value: string;
  count: number;
  children: React.ReactNode;
  label?: string;
  valid?: boolean;
  muted?: boolean;
  disabled?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: value, disabled });
  const t = useTranslations("tasks");
  return (
    <section
      ref={setNodeRef}
      data-lane={value}
      data-valid={valid || undefined}
      data-muted={muted || undefined}
      className={"lane " + value + (isOver ? " target" : "")}
    >
      <h2>
        {label ?? t(value)} <span className="status">{count}</span>
      </h2>
      {children}
    </section>
  );
}
function TicketIdentity({ task }: { task: TaskCard }) {
  return (
    <span className="ticket-identity">
      <span className="ticket-type-icon" style={{ color: task.configurationType?.color }}>
        <TaskTypeIcon icon={task.configurationType?.icon} />
      </span>
      <code>{task.code}</code>
    </span>
  );
}
function Ticket({
  task,
  moving,
  sprints,
  active,
  editable,
  person,
  assignment,
  open,
}: {
  task: TaskCard;
  moving: boolean;
  sprints?: Sprint[];
  active?: Sprint;
  editable: boolean;
  person?: Person;
  assignment?: { teamName?: string };
  open: (id: string) => void;
}) {
  const t = useTranslations("tasks"),
    changing = useAppSelector((s) => !!s.changes[task.id]);
  const saving = changing || moving;
  const sprint = sprints?.find((s) => s.id === task.sprintId);
  const movable = editable && sprint?.state !== "COMPLETED";
  const ahead = distance(sprints ?? [], task.sprintId);
  const deferredTitle = !task.sprintId || (!!active && ahead > 0);
  const assigneeName = person?.displayName ?? t("unassigned");
  return (
    <DraggableTicket
      task={task}
      saving={saving}
      movable={movable}
    >
      <div className="ticket-head">
        <TicketIdentity task={task} />
        <Priority value={task.priority} />
      </div>
      <button
        className={deferredTitle ? "task-link deferred-title" : "task-link"}
        onClick={() => open(task.id)}
      >
        {task.title}
      </button>
      <span className="ticket-type">
        {task.configurationType?.name ?? task.configured?.typeId ?? t("defaultTaskType")}
      </span>
      {sprints && (
        <div className="subtle" aria-live="polite">
          {saving
            ? t("saving")
            : ahead
              ? t("ahead", { n: ahead })
              : sprint?.state === "COMPLETED"
                ? t("closed")
                : (sprint?.name ?? t("backlog"))}
        </div>
      )}
      {task.dueDate && (
        <span className="flex w-full gap-[8px] subtle justify-start">
          <CalendarIcon />
          {task.dueDate}
        </span>
      )}
      <div className={assignment ? "flex min-w-0 items-center justify-between gap-2" : "ticket-head"}>
        <div className="flex min-w-0 items-center gap-4">
          <span
            title={assigneeName}
            aria-label={assignment ? undefined : assigneeName}
            aria-hidden={assignment ? true : undefined}
            className="avatar shrink-0"
          >
            {person
              ? person.displayName
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
              : "—"}
          </span>
          <span className="subtle wrap-anywhere">{assigneeName}</span>
        </div>
        {assignment?.teamName && (
          <span className="subtle max-w-[45%] shrink-0 text-right wrap-anywhere">
            {assignment.teamName}
          </span>
        )}
      </div>
    </DraggableTicket>
  );
}

function DraggableTicket({
  task,
  saving,
  movable,
  children,
}: {
  task: TaskCard;
  saving: boolean;
  movable: boolean;
  children: React.ReactNode;
}) {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: !movable || saving,
  });

  return (
    <article
      {...listeners}
      data-movable={movable && !saving}
      data-code={task.code}
      aria-busy={saving}
      ref={setNodeRef}
      className={"ticket panel" + (isDragging ? " dragging" : "")}
    >
      {children}
    </article>
  );
}
