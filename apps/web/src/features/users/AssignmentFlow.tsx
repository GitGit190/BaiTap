"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ReactFlow,
  Handle,
  Position,
  type Node,
  type NodeProps,
  type Edge,
  type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { MembershipImpact } from "@colen/shared";
import { Check } from "@/components/ui/Controls";
import styles from "./membership.module.css";

type TaskData = {
  projectTeamId: string;
  label: string;
  detail: string;
  checked: boolean;
  hideHandle: boolean;
  onCheck: (checked: boolean) => void;
  onClear?: () => void;
};
type TaskNode = Node<TaskData, "task">;
type MemberNode = Node<{ label: string; detail: string; projectTeamId: string }, "member">;
type GroupNode = Node<{ label: string }, "group">;

function TaskCard({ data }: NodeProps<TaskNode>) {
  const t = useTranslations("membership");
  return (
    <div className={`${styles.node} ${data.checked ? styles.checked : ""}`} data-project-team-id={data.projectTeamId}>
      <Check
        label={data.label}
        checked={data.checked}
        onChange={data.onCheck}
      />
      <span className={styles.nodeDetail}>{data.detail}</span>
      {data.onClear && (
        <button
          type="button"
          className="sr-only focus:not-sr-only"
          onClick={data.onClear}
        >
          {t("removeConnection")}
        </button>
      )}
      <Handle
        type="source"
        position={Position.Right}
        style={{
          opacity: data.hideHandle ? 0 : 1,
          pointerEvents: data.hideHandle ? "none" : "auto",
        }}
      />
    </div>
  );
}

function MemberCard({ data }: NodeProps<MemberNode>) {
  return (
    <div className={styles.node} data-project-team-id={data.projectTeamId}>
      <Handle type="target" position={Position.Left} />
      <strong>{data.label}</strong>
      <span className={styles.nodeDetail}>{data.detail}</span>
    </div>
  );
}

function GroupCard({ data }: NodeProps<GroupNode>) {
  return (
    <div className={styles.group} aria-label={data.label}>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes = { task: TaskCard, member: MemberCard, group: GroupCard };
const rowHeight = 90;
const taskNodeId = (id: string) => "task_" + id;
const memberNodeId = (pairId: string, id: string) =>
  "member_" + pairId + "_" + id;

export function AssignmentFlow({
  tasks,
  members,
  assignments,
  onAssign,
  onClear,
}: {
  tasks: MembershipImpact["tasks"];
  members: MembershipImpact["members"];
  assignments: Record<string, string>;
  onAssign: (taskIds: string[], userId: string) => void;
  onClear: (taskId: string) => void;
}) {
  const t = useTranslations("membership");
  const taskText = useTranslations("tasks");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [invalid, setInvalid] = useState(false);
  const selectedTasks = tasks.filter((task) => selected.has(task.id));
  const multiple = selectedTasks.length > 1;
  function check(id: string, checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setInvalid(false);
  }
  const taskNodes: TaskNode[] = tasks.map((task, index) => ({
    id: taskNodeId(task.id),
    type: "task",
    position: { x: 16, y: 16 + index * rowHeight },
    draggable: false,
    selectable: false,
    zIndex: 2,
    data: {
        projectTeamId: task.projectTeamId,
      label: task.code + " · " + task.title,
      detail: [
        task.projectName,
        task.teamName,
        !assignments[task.id] && taskText("unassigned"),
      ]
        .filter(Boolean)
        .join(" · "),
      checked: selected.has(task.id),
      hideHandle: multiple && selected.has(task.id),
      onCheck: (checked) => check(task.id, checked),
      onClear: assignments[task.id] ? () => onClear(task.id) : undefined,
    },
  }));
  const memberNodes: MemberNode[] = members.map((member, index) => ({
    id: memberNodeId(member.projectTeamId, member.id),
    type: "member",
    position: { x: 350, y: 16 + index * rowHeight },
    draggable: false,
    selectable: false,
    data: {
        projectTeamId: member.projectTeamId,
      label: member.displayName,
      detail: [member.projectName, member.teamName, member.jobTitle]
        .filter(Boolean)
        .join(" · "),
    },
  }));
  const indices = tasks.flatMap((task, index) =>
    selected.has(task.id) ? [index] : [],
  );
  const groupNodes: GroupNode[] = multiple
    ? [
        {
          id: "selection",
          type: "group",
          draggable: false,
          selectable: false,
          zIndex: 1,
          position: { x: 8, y: 8 + Math.min(...indices) * rowHeight },
          style: {
            width: 286,
            height:
              (Math.max(...indices) - Math.min(...indices)) * rowHeight + 84,
          },
          data: { label: t("selected", { count: selectedTasks.length }) },
        },
      ]
    : [];
  const edges: Edge[] = tasks.flatMap((task) => {
    const userId = assignments[task.id];
    return userId
      ? [
          {
            id: "assignment_" + task.id,
            source: taskNodeId(task.id),
            target: memberNodeId(task.projectTeamId, userId),
            selectable: false,
            interactionWidth: 32,
          },
        ]
      : [];
  });
  function assign(ids: string[], target: string, group = false) {
    const member = members.find(
      (item) => memberNodeId(item.projectTeamId, item.id) === target,
    );
    if (!member || !ids.length) return;
    if (
      !ids.every((id) => {
        const task = tasks.find((item) => item.id === id);
        if (!task) return false;
        if (!group) return task.projectTeamId === member.projectTeamId;
        return members.some(
          (item) =>
            item.id === member.id && item.projectTeamId === task.projectTeamId,
        );
      })
    ) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onAssign(ids, member.id);
  }
  function connect(connection: Connection) {
    const ids =
      connection.source === "selection"
        ? selectedTasks.map((task) => task.id)
        : tasks
            .filter((task) => taskNodeId(task.id) === connection.source)
            .map((task) => task.id);
    assign(ids, connection.target, connection.source === "selection");
  }
  return (
    <div className="stack">
      <Check
        label={t("selectAll")}
        checked={tasks.length > 0 && selectedTasks.length === tasks.length}
        onChange={(checked) => {
          setSelected(new Set(checked ? tasks.map((task) => task.id) : []));
          setInvalid(false);
        }}
      />
      <p className="subtle">{t("flowHelp")}</p>
      {invalid && (
        <p role="alert" className="text-danger">
          {taskText("assigneeOutsideTeam")}
        </p>
      )}
      <div className={styles.flowScroll}>
        <div
          className={styles.flow}
          style={{
            height: Math.max(1, tasks.length, members.length) * rowHeight + 32,
          }}
        >
          <ReactFlow
            nodes={[...taskNodes, ...memberNodes, ...groupNodes]}
            edges={edges}
            nodeTypes={nodeTypes}
            nodesDraggable={false}
            nodesFocusable={false}
            elementsSelectable={false}
            panOnDrag={false}
            panOnScroll={false}
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}
            preventScrolling={false}
            minZoom={1}
            maxZoom={1}
            onConnect={connect}
            onEdgeClick={(_, edge) => {
              const task = tasks.find(
                (item) => "assignment_" + item.id === edge.id,
              );
              if (task) onClear(task.id);
            }}
            onNodeClick={(_, node) => {
              if (node.type === "member")
                assign(
                  selectedTasks.map((task) => task.id),
                  node.id,
                  selectedTasks.length > 1,
                );
            }}
          />
        </div>
      </div>
    </div>
  );
}
