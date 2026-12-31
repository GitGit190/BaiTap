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
  label: string;
  checked: boolean;
  hideHandle: boolean;
  onCheck: (checked: boolean) => void;
};
type TaskNode = Node<TaskData, "task">;
type MemberNode = Node<{ label: string; detail: string }, "member">;
type GroupNode = Node<{ label: string }, "group">;

function TaskCard({ data }: NodeProps<TaskNode>) {
  return (
    <div className={`${styles.node} ${data.checked ? styles.checked : ""}`}>
      <Check
        label={data.label}
        checked={data.checked}
        onChange={data.onCheck}
      />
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
    <div className={styles.node}>
      <Handle type="target" position={Position.Left} />
      <strong>{data.label}</strong>
      <span className="subtle">{data.detail}</span>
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
const rowHeight = 82;

export function AssignmentFlow({
  tasks,
  members,
  assignments,
  onAssign,
}: {
  tasks: MembershipImpact["tasks"];
  members: MembershipImpact["members"];
  assignments: Record<string, string>;
  onAssign: (taskIds: string[], userId: string) => void;
}) {
  const t = useTranslations("membership");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const selectedTasks = tasks.filter((task) => selected.has(task.id));
  const multiple = selectedTasks.length > 1;
  function check(id: string, checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  const taskNodes: TaskNode[] = tasks.map((task, index) => ({
    id: "task:" + task.id,
    type: "task",
    position: { x: 16, y: 16 + index * rowHeight },
    draggable: false,
    selectable: false,
    zIndex: 2,
    data: {
      label: task.code + " · " + task.title,
      checked: selected.has(task.id),
      hideHandle: multiple && selected.has(task.id),
      onCheck: (checked) => check(task.id, checked),
    },
  }));
  const memberNodes: MemberNode[] = members.map((member, index) => ({
    id: "member:" + member.projectTeamId + ":" + member.id,
    type: "member",
    position: { x: 350, y: 16 + index * rowHeight },
    draggable: false,
    selectable: false,
    data: {
      label: member.displayName,
      detail: [member.teamName, member.jobTitle].filter(Boolean).join(" · "),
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
              (Math.max(...indices) - Math.min(...indices)) * rowHeight + 80,
            pointerEvents: "none",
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
            id: "assignment:" + task.id,
            source: "task:" + task.id,
            target: "member:" + task.projectTeamId + ":" + userId,
            selectable: false,
          },
        ]
      : [];
  });
  function connect(connection: Connection) {
    const member = memberNodes.find((node) => node.id === connection.target);
    if (!member) return;
    const [, pairId, userId] = member.id.split(":");
    const sourceId = connection.source.startsWith("task:")
      ? connection.source.slice(5)
      : "";
    const ids =
      connection.source === "selection"
        ? selectedTasks.map((task) => task.id)
        : sourceId
          ? [sourceId]
          : [];
    const valid = ids.filter((id) =>
      tasks.some((task) => task.id === id && task.projectTeamId === pairId),
    );
    if (valid.length === ids.length && valid.length) onAssign(valid, userId);
  }
  return (
    <div className="stack">
      <Check
        label={t("selectAll")}
        checked={tasks.length > 0 && selectedTasks.length === tasks.length}
        onChange={(checked) =>
          setSelected(new Set(checked ? tasks.map((task) => task.id) : []))
        }
      />
      <p className="subtle">{t("flowHelp")}</p>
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
            onNodeClick={(_, node) => {
              if (node.type !== "member" || !selectedTasks.length) return;
              const [, pairId, userId] = node.id.split(":");
              if (selectedTasks.every((task) => task.projectTeamId === pairId))
                onAssign(
                  selectedTasks.map((task) => task.id),
                  userId,
                );
            }}
            proOptions={{ hideAttribution: true }}
          />
        </div>
      </div>
    </div>
  );
}
