"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ReactFlow,
  Background,
  Controls,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { ConfigTaskType, TaskConfiguration } from "@colen/shared";
import { Choice, Check } from "@/components/ui/Controls";
import { RuleEditor } from "./RuleEditor";

export function WorkflowEditor({
  config,
  type,
  onChange,
}: {
  config: TaskConfiguration;
  type: ConfigTaskType;
  onChange: (type: ConfigTaskType) => void;
}) {
  const t = useTranslations("configuration");
  const [selected, select] = useState("");
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [positions, setPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const workflow = type.workflow;
  const update = (next: ConfigTaskType["workflow"]) =>
    onChange({ ...type, workflow: next });
  const nodes: Node[] = workflow.statusIds.flatMap((id, index) => {
    const status = config.statuses.find((s) => s.id === id);
    return status
      ? [
          {
            id,
            position: positions[id] ??
              workflow.positions[id] ?? { x: index * 200, y: 50 },
            data: { label: status.name },
            style: {
              borderColor: status.color,
              borderWidth: id === workflow.initialStatusId ? 3 : 1,
            },
          },
        ]
      : [];
  });
  const edges: Edge[] = workflow.transitions.map((edge) => ({
    id: edge.id,
    source: edge.from,
    target: edge.to,
    label: t("transition"),
    selected: selected === edge.id,
  }));
  const edge = workflow.transitions.find((item) => item.id === selected);
  const updateEdge = (patch: Partial<NonNullable<typeof edge>>) =>
    update({
      ...workflow,
      transitions: workflow.transitions.map((item) =>
        item.id === selected ? { ...item, ...patch } : item,
      ),
    });
  function connect(connection: Connection) {
    const { source, target } = connection;
    if (
      !source ||
      !target ||
      workflow.transitions.some((e) => e.from === source && e.to === target)
    )
      return;
    const id = crypto.randomUUID();
    update({
      ...workflow,
      transitions: [
        ...workflow.transitions,
        {
          id,
          from: source,
          to: target,
          requiredFieldIds: [],
          condition: null,
          actor: "member",
        },
      ],
    });
    select(id);
  }
  return (
    <div className="stack">
      <fieldset className="toolbar">
        <legend>{t("statuses")}</legend>
        {config.statuses.map((s) => (
          <Check
            key={s.id}
            label={s.name}
            checked={workflow.statusIds.includes(s.id)}
            onChange={(checked) => {
              const statusIds = checked
                ? [...workflow.statusIds, s.id]
                : workflow.statusIds.filter((id) => id !== s.id);
              if (!statusIds.length) return;
              update({
                ...workflow,
                statusIds,
                initialStatusId: statusIds.includes(workflow.initialStatusId)
                  ? workflow.initialStatusId
                  : statusIds[0],
                transitions: workflow.transitions.filter(
                  (e) => statusIds.includes(e.from) && statusIds.includes(e.to),
                ),
              });
            }}
          />
        ))}
      </fieldset>
      <Choice
        label={t("initial")}
        value={workflow.initialStatusId}
        options={config.statuses
          .filter((s) => workflow.statusIds.includes(s.id))
          .map((s) => ({ value: s.id, label: s.name }))}
        onChange={(initialStatusId) => update({ ...workflow, initialStatusId })}
      />
      <div className="panel" style={{ height: 360 }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onConnect={connect}
          onNodeDrag={(_, node) =>
            setPositions((previous) => ({
              ...previous,
              [node.id]: node.position,
            }))
          }
          onNodeDragStop={(_, node) => {
            update({
              ...workflow,
              positions: { ...workflow.positions, [node.id]: node.position },
            });
            setPositions({});
          }}
          onEdgeClick={(_, e) => select(e.id)}
          onPaneClick={() => select("")}
        >
          <Background />
          <Controls />
        </ReactFlow>
      </div>
      <div className="toolbar">
        <Choice
          label={t("from")}
          value={source || "__none"}
          options={[
            { value: "__none", label: t("none") },
            ...nodes.map((n) => ({
              value: n.id,
              label: config.statuses.find((s) => s.id === n.id)!.name,
            })),
          ]}
          onChange={setSource}
        />
        <Choice
          label={t("to")}
          value={target || "__none"}
          options={[
            { value: "__none", label: t("none") },
            ...nodes.map((n) => ({
              value: n.id,
              label: config.statuses.find((s) => s.id === n.id)!.name,
            })),
          ]}
          onChange={setTarget}
        />
        <button
          className="secondary"
          disabled={
            !source || !target || source === "__none" || target === "__none"
          }
          onClick={() =>
            connect({ source, target, sourceHandle: null, targetHandle: null })
          }
        >
          {t("add")}
        </button>
      </div>
      <Choice
        label={t("transition")}
        value={selected || "__none"}
        options={[
          { value: "__none", label: t("none") },
          ...workflow.transitions.map((e) => ({
            value: e.id,
            label:
              (config.statuses.find((s) => s.id === e.from)?.name ?? e.from) +
              " → " +
              (config.statuses.find((s) => s.id === e.to)?.name ?? e.to),
          })),
        ]}
        onChange={(v) => select(v === "__none" ? "" : v)}
      />
      {edge && (
        <div className="panel stack">
          <Choice
            label={t("actor")}
            value={edge.actor}
            options={["member", "assignee", "reporter"].map((v) => ({
              value: v,
              label: t(v),
            }))}
            onChange={(v) => updateEdge({ actor: v as typeof edge.actor })}
          />
          <fieldset className="stack">
            <legend>{t("required")}</legend>
            {config.fields
              .filter((f) =>
                type.form.some((g) => g.rows.flat().includes(f.id)),
              )
              .map((f) => (
                <Check
                  key={f.id}
                  label={f.name}
                  checked={edge.requiredFieldIds.includes(f.id)}
                  onChange={(v) =>
                    updateEdge({
                      requiredFieldIds: v
                        ? [...edge.requiredFieldIds, f.id]
                        : edge.requiredFieldIds.filter((id) => id !== f.id),
                    })
                  }
                />
              ))}
          </fieldset>
          <RuleEditor
            rule={edge.condition}
            fields={config.fields.filter((f) =>
              type.form.some((g) => g.rows.flat().includes(f.id)),
            )}
            onChange={(condition) => updateEdge({ condition })}
          />
          <button
            className="secondary"
            type="button"
            onClick={() => {
              update({
                ...workflow,
                transitions: workflow.transitions.filter(
                  (e) => e.id !== selected,
                ),
              });
              select("");
            }}
          >
            {t("remove")}
          </button>
        </div>
      )}
    </div>
  );
}
