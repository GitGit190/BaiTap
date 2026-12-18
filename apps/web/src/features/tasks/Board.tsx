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
import { DragHandleDots2Icon, CalendarIcon } from "@radix-ui/react-icons";
import { status, type TaskCard, type Sprint, type Person } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import type { ProjectScope } from "@/layouts/Workspace";
import { tasksApi } from "@/services/tasksApi";
import { projectsApi } from "@/services/projectsApi";
import { useAppSelector } from "@/store/hooks";
import { distance, visibleStatus } from "./changes";
import { Priority } from "./Priority";
import { Status, useStatusChange } from "./Status";
import { useDrawer } from "./TaskDrawer";
import { Progress } from "../sprints/Reports";
import "./board.css";
export function Board(scope: ProjectScope) {
  const { projectTeamApiPath, project } = scope,
    t = useTranslations("tasks");
  const { create, drawer, open } = useDrawer(scope);
  const [filter, setFilter] = useState("all");
  const result = tasksApi.useBoardQuery(projectTeamApiPath, {
    refetchOnMountOrArgChange: true,
  });
  const members = projectsApi.useAssigneesQuery(projectTeamApiPath);
  if (result.error || !result.currentData)
    return <QueryState query={result} view="board" />;
  const { tasks, sprints } = result.currentData;
  const active = sprints?.find((s) => s.state === "ACTIVE");
  const rows = tasks.filter(
    (r) => filter === "all" || (r.sprintId ?? "backlog") === filter,
  );
  return (
    <>
      <div className="toolbar">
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
        <span className="subtle">{t("count", { n: rows.length })}</span>
        {active && project.permissions.includes("VIEW_REPORT") && (
          <Progress scope={scope} sprint={active} />
        )}
        {create}
      </div>
      <BoardGrid
        rows={rows}
        ticketProps={(task) => ({
          open,
          sprints,
          active,
          editable:
            !project.archivedAt &&
            project.permissions.includes("CHANGE_STATUS"),
          person: members.currentData?.find((p) => p.id === task.assigneeId),
        })}
      />
      {drawer}
    </>
  );
}
export function BoardGrid<T extends TaskCard>({
  rows,
  ticketProps,
}: {
  rows: T[];
  ticketProps: (
    task: T,
  ) => Omit<React.ComponentProps<typeof Ticket>, "task">;
}) {
  const [drag, setDrag] = useState<TaskCard>();
  const pending = useAppSelector((s) => s.changes);
  const change = useStatusChange();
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
        if (moved && over) void change(moved, String(over.id));
        setDrag(undefined);
      }}
    >
      <div className="board">
        {status.options.map((value) => {
          const group = rows.filter(
            (task) => visibleStatus(task, pending) === value,
          );
          return (
            <Lane key={value} value={value} count={group.length}>
              {group.map((task) => (
                <Ticket key={task.id} task={task} {...ticketProps(task)} />
              ))}
            </Lane>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null} style={{ zIndex: "var(--layer-drag)" }}>
        {drag && (
          <div className="panel ticket floating">
            <code>{drag.code}</code>
            {drag.title}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
function Lane({
  value,
  count,
  children,
}: {
  value: string;
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: value });
  const t = useTranslations("tasks");
  return (
    <section
      ref={setNodeRef}
      data-lane={value}
      className={"lane " + value + (isOver ? " target" : "")}
    >
      <h2>
        {t(value)} <span className="status">{count}</span>
      </h2>
      {children}
    </section>
  );
}
function Ticket({
  task,
  sprints,
  active,
  editable,
  person,
  assignment,
  open,
}: {
  task: TaskCard;
  sprints?: Sprint[];
  active?: Sprint;
  editable: boolean;
  person?: Person;
  assignment?: { teamName?: string };
  open: (id: string) => void;
}) {
  const t = useTranslations("tasks"),
    saving = useAppSelector((s) => !!s.changes[task.id]);
  const sprint = sprints?.find((s) => s.id === task.sprintId);
  const movable = editable && sprint?.state !== "COMPLETED";
  const ahead = distance(sprints ?? [], task.sprintId);
  const assigneeName = person?.displayName ?? t("unassigned");
  return (
    <DraggableTicket
      task={task}
      saving={saving}
      movable={movable}
      dim={!!active && task.sprintId !== active.id}
    >
      <div className="ticket-head">
        <code>{task.code}</code>
        <Priority value={task.priority} />
        {movable && (
          <button
            disabled={saving}
            aria-label={t("drag", { code: task.code })}
            className="handle icon-button"
          >
            <DragHandleDots2Icon />
          </button>
        )}
      </div>
      <button className="task-link" onClick={() => open(task.id)}>
        {task.title}
      </button>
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
        <span className="ticket-head subtle">
          <CalendarIcon />
          {task.dueDate}
        </span>
      )}
      <div className={assignment ? "flex min-w-0 items-center justify-between gap-2" : "ticket-head"}>
        <span
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <Status task={task} editable={movable} />
        </span>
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
          {assignment && (
            <span className="subtle wrap-anywhere">{assigneeName}</span>
          )}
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
  dim,
  children,
}: {
  task: TaskCard;
  saving: boolean;
  movable: boolean;
  dim: boolean;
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
      className={
        "ticket panel" + (dim ? " dim" : "") + (isDragging ? " dragging" : "")
      }
    >
      {children}
    </article>
  );
}
