"use client";
import { BaseEdge, EdgeLabelRenderer, useInternalNode, type Edge, type EdgeProps } from "@xyflow/react";
import { useTranslations } from "next-intl";
import { LockClosedIcon, MixerHorizontalIcon, Pencil1Icon } from "@radix-ui/react-icons";
import type { WorkflowTransition } from "@colen/shared";
import { transitionCurve, type Box } from "./workflow-layout";
import styles from "./workflow.module.css";

export type TransitionEdge = Edge<
  { transition: WorkflowTransition; hasReverse: boolean; dimmed: boolean; name: string; onSelect: () => void },
  "transition"
>;

function useBox(id: string): Box | undefined {
  const node = useInternalNode(id);
  const { width, height } = node?.measured ?? {};
  return node && width && height ? { ...node.internals.positionAbsolute, width, height } : undefined;
}

export function WorkflowEdge({ source, target, data, selected, markerEnd }: EdgeProps<TransitionEdge>) {
  const t = useTranslations("configuration");
  const from = useBox(source), to = useBox(target);
  if (!from || !to || !data) return null;
  const { transition, hasReverse, dimmed, name, onSelect } = data;
  const { path, label } = transitionCurve(from, to, hasReverse);
  const rules = [
    transition.actor !== "member" && { icon: <LockClosedIcon />, text: t("actor") },
    transition.condition && { icon: <MixerHorizontalIcon />, text: t("condition") },
    transition.requiredFieldIds.length > 0 && { icon: <Pencil1Icon />, text: t("requiredOnTransition") },
  ].filter((item) => !!item);
  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} interactionWidth={22}
        className={styles.edge} data-selected={selected} data-dimmed={dimmed} />
      {rules.length > 0 && (
        <EdgeLabelRenderer>
          <button type="button" className={"nodrag nopan " + styles.edgeLabel}
            data-selected={selected} data-dimmed={dimmed} onClick={onSelect}
            aria-label={name + " · " + rules.map((rule) => rule.text).join(", ")}
            title={rules.map((rule) => rule.text).join(", ")}
            style={{ transform: `translate(-50%, -50%) translate(${label.x}px, ${label.y}px)` }}>
            {rules.map((rule) => <span key={rule.text} aria-hidden>{rule.icon}</span>)}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
