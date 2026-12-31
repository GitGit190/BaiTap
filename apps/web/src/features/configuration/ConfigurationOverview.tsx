"use client";
import { TypesPanel } from "./TypesPanel";
import { FieldsPanel } from "./FieldsPanel";
import { StatusesPanel } from "./StatusesPanel";
import styles from "./configuration.module.css";

export function ConfigurationOverview() {
  return (
    <div className={styles.overview}>
      <TypesPanel />
      <FieldsPanel />
      <StatusesPanel />
    </div>
  );
}
