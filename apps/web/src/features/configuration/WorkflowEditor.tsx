"use client";
import { useEffect, useState, type DragEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Background, BackgroundVariant, ConnectionMode, Controls, MarkerType, ReactFlow, ReactFlowProvider,
  useNodesInitialized, useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { CopyIcon, MagicWandIcon, PlusIcon } from "@radix-ui/react-icons";
import {
  withoutStatus,
  workflowStatusIds,
  type ConfigTaskType,
  type Person,
  type TaskConfiguration,
  type TaskWorkflow,
} from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { newId } from "./ConfigurationProvider";
import { WorkflowEdge, type TransitionEdge } from "./WorkflowEdge";
import { WorkflowInspector, type Selection } from "./WorkflowInspector";
import { WorkflowNode, type StatusNode } from "./WorkflowNode";
import { addWorkflowStatus, arrangeWorkflow, canConnect, connectStatuses, type Point } from "./workflow-layout";
import styles from "./workflow.module.css";

const nodeTypes = { status: WorkflowNode };
const edgeTypes = { transition: WorkflowEdge };
// A plain number would mean pixels.
const FIT = { padding: "8%", maxZoom: 1 } as const;
const STATUS_DATA = "application/x-colen-status";

type Props = {
  config: TaskConfiguration;
  type: ConfigTaskType;
  people: Person[];
  /** Missing when the workflow can only be read. */
  onChange?: (workflow: TaskWorkflow) => void;
};

export function WorkflowEditor(props: Props) {
  return <ReactFlowProvider><Diagram {...props} /></ReactFlowProvider>;
}

function Diagram({ config, type, people, onChange }: Props) {
  const t = useTranslations("configuration");
  const { workflow } = type;
  const flow = useReactFlow();
  const [selection, select] = useState<Selection>();
  const [hovered, setHovered] = useState<string>();
  // Positions while dragging and the sizes React Flow measured.
  const [moving, setMoving] = useState<Record<string, Point>>({});
  const [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [copyFrom, setCopyFrom] = useState<ConfigTaskType>();

  // The first fit needs the measured sizes, otherwise the outer statuses are cut off.
  const measured = useNodesInitialized();
  useEffect(() => {
    if (measured) void flow.fitView(FIT);
  }, [measured, flow]);

  const used = workflowStatusIds(workflow);
  const unused = config.statuses.filter((item) => !used.includes(item.id));
  const nameOf = (id: string) => config.statuses.find((item) => item.id === id)?.name ?? id;
  const focusedStatus = selection?.kind === "status" ? selection.id : hovered;
  const isFocused = (edge: { id: string; from: string; to: string }) =>
    selection?.kind === "transition"
      ? edge.id === selection.id
      : !focusedStatus || edge.from === focusedStatus || edge.to === focusedStatus;

  const shown = workflow.transitions.filter(isFocused);
  const nodes: StatusNode[] = config.statuses.filter((item) => used.includes(item.id)).map((status, index) => ({
    id: status.id,
    type: "status",
    position: moving[status.id] ?? workflow.positions[status.id] ?? { x: index * 260, y: 0 },
    measured: sizes[status.id],
    selected: selection?.kind === "status" && selection.id === status.id,
    deletable: status.id !== workflow.initialStatusId,
    ariaLabel: t("statuses") + " · " + status.name,
    data: {
      status,
      initial: status.id === workflow.initialStatusId,
      readOnly: !onChange,
      dimmed: (!!focusedStatus || selection?.kind === "transition") && status.id !== focusedStatus &&
        !shown.some((edge) => edge.from === status.id || edge.to === status.id),
    },
  }));
  const edges: TransitionEdge[] = workflow.transitions.map((edge) => {
    const selected = selection?.kind === "transition" && selection.id === edge.id;
    const active = selected || (!!focusedStatus && isFocused(edge));
    return {
      id: edge.id,
      type: "transition",
      source: edge.from,
      target: edge.to,
      selected: active,
      zIndex: active ? 1 : 0,
      ariaLabel: t("transition") + " · " + nameOf(edge.from) + " → " + nameOf(edge.to),
      markerEnd: {
        type: MarkerType.ArrowClosed, width: 16, height: 16,
        color: active ? "var(--color-action-primary)" : "var(--color-border-control)",
      },
      data: {
        transition: edge,
        hasReverse: workflow.transitions.some((item) => item.from === edge.to && item.to === edge.from),
        dimmed: !isFocused(edge),
        name: nameOf(edge.from) + " → " + nameOf(edge.to),
        onSelect: () => select({ kind: "transition", id: edge.id }),
      },
    };
  });

  const fitSoon = () => setTimeout(() => void flow.fitView({ ...FIT, duration: 200 }), 50);
  const addStatus = (id: string, position?: Point) => {
    onChange?.(addWorkflowStatus(workflow, id, position));
    select({ kind: "status", id });
    if (!position) fitSoon();
  };
  const drop = (event: DragEvent) => {
    const id = event.dataTransfer.getData(STATUS_DATA);
    if (!unused.some((item) => item.id === id)) return;
    event.preventDefault();
    addStatus(id, flow.screenToFlowPosition({ x: event.clientX - 90, y: event.clientY - 28 }));
  };
  const others = config.types.filter((item) => item.id !== type.id);

  return (
    <div className={styles.editor}>
      <div className={styles.stage}>
        {onChange && (
          <div className={styles.tools}>
            <div className={styles.tray} role="group" aria-label={t("unusedStatuses")}>
              <span className="subtle">{t("unusedStatuses")}</span>
              {unused.map((status) => (
                <button key={status.id} type="button" draggable className={styles.chip}
                  aria-label={t("addToWorkflow") + " · " + status.name}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(STATUS_DATA, status.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onClick={() => addStatus(status.id)}>
                  <span className={styles.dot} style={{ backgroundColor: status.color }} aria-hidden />
                  {status.name}
                  <PlusIcon aria-hidden />
                </button>
              ))}
              {!unused.length && <span className={styles.trayEmpty}>{t("allStatusesUsed")}</span>}
            </div>
            <button type="button" className="secondary" onClick={() => {
              onChange(arrangeWorkflow(workflow, config.statuses));
              fitSoon();
            }}><MagicWandIcon aria-hidden /> {t("arrange")}</button>
            {others.length > 0 && (
              <Choice key={type.id + copyFrom?.id} label={t("copyWorkflow")} externalLabel className={styles.copy}
                value="" placeholder={t("copyWorkflow")}
                options={others.map((item) => ({ value: item.id, label: item.name, icon: <CopyIcon /> }))}
                onChange={(id) => setCopyFrom(others.find((item) => item.id === id))} />
            )}
          </div>
        )}
        <div className={styles.canvas} role="region" aria-label={t("workflow") + " · " + type.name}
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes(STATUS_DATA)) event.preventDefault();
          }}
          onDrop={drop}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            fitViewOptions={FIT}
            minZoom={0.3}
            maxZoom={1.75}
            connectionMode={ConnectionMode.Loose}
            connectionRadius={48}
            nodesDraggable={!!onChange}
            nodesConnectable={!!onChange}
            deleteKeyCode={onChange ? ["Delete", "Backspace"] : null}
            multiSelectionKeyCode={null}
            selectionKeyCode={null}
            preventScrolling={false}
            zoomOnScroll={false}
            connectionLineStyle={{ stroke: "var(--color-action-primary)", strokeWidth: 2 }}
            isValidConnection={({ source, target }) => canConnect(workflow, source, target)}
            onConnect={({ source, target }) => {
              const id = newId();
              onChange?.(connectStatuses(workflow, id, source, target));
              select({ kind: "transition", id });
            }}
            onNodesChange={(changes) => {
              for (const change of changes) {
                if (change.type === "dimensions" && change.dimensions) {
                  const { id, dimensions } = change;
                  setSizes((old) => ({ ...old, [id]: dimensions }));
                }
                if (change.type === "position" && change.position) {
                  const { id, position } = change;
                  setMoving((old) => ({ ...old, [id]: position }));
                }
                // Enter selects a focused status without a click.
                if (change.type === "select" && change.selected) select({ kind: "status", id: change.id });
              }
            }}
            onEdgesChange={(changes) => {
              for (const change of changes)
                if (change.type === "select" && change.selected) select({ kind: "transition", id: change.id });
            }}
            onNodeDragStop={(_, node) => {
              onChange?.({ ...workflow, positions: { ...workflow.positions, [node.id]: node.position } });
              setMoving({});
            }}
            onNodeClick={(_, node) => select({ kind: "status", id: node.id })}
            onEdgeClick={(_, edge) => select({ kind: "transition", id: edge.id })}
            onNodeMouseEnter={(_, node) => setHovered(node.id)}
            onNodeMouseLeave={() => setHovered(undefined)}
            onPaneClick={() => select(undefined)}
            onDelete={({ nodes, edges }) => {
              const removed = new Set(edges.map((edge) => edge.id));
              const next = nodes.reduce((current, node) => withoutStatus(current, node.id), workflow);
              onChange?.({ ...next, transitions: next.transitions.filter((edge) => !removed.has(edge.id)) });
              select(undefined);
            }}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} color="var(--color-border-subtle)" />
            <Controls showInteractive={false} fitViewOptions={FIT} />
          </ReactFlow>
        </div>
      </div>
      <WorkflowInspector config={config} workflow={workflow} people={people}
        selection={selection} onSelect={select} onChange={onChange} />
      {copyFrom && (
        <Modal title={t("copyWorkflow")} alert close={() => setCopyFrom(undefined)}>
          <p>{t("confirmCopyWorkflow", { from: copyFrom.name, to: type.name })}</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="secondary" onClick={() => setCopyFrom(undefined)}>{t("cancel")}</button>
            <button type="button" className="primary" onClick={() => {
              onChange?.(structuredClone(copyFrom.workflow));
              select(undefined);
              setCopyFrom(undefined);
              fitSoon();
            }}>{t("copy")}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
