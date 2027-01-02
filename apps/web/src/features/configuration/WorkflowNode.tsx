"use client";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { useTranslations } from "next-intl";
import { PlayIcon } from "@radix-ui/react-icons";
import type { ConfigStatus } from "@colen/shared";
import styles from "./workflow.module.css";

export type StatusNode = Node<
  { status: ConfigStatus; initial: boolean; dimmed: boolean; readOnly: boolean },
  "status"
>;

const sides = [Position.Top, Position.Right, Position.Bottom, Position.Left];

export function WorkflowNode({ data, selected }: NodeProps<StatusNode>) {
  const t = useTranslations("configuration");
  const { status, initial, dimmed, readOnly } = data;
  return (
    <div className={styles.node} data-selected={selected} data-dimmed={dimmed}
      style={{ "--status-color": status.color } as React.CSSProperties}>
      <span className={styles.dot} aria-hidden />
      <span className={styles.nodeText}>
        <strong>{status.name}</strong>
        <small>{t(status.category)}</small>
      </span>
      {initial && <span className={styles.initial} title={t("initial")}><PlayIcon aria-label={t("initial")} /></span>}
      {sides.map((side) => (
        <Handle key={side} id={side} type="source" position={side} className={styles.handle}
          isConnectable={!readOnly} data-hidden={readOnly} />
      ))}
    </div>
  );
}
