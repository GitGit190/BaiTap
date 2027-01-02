"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import type { Person, TaskConfiguration, TaskWorkflow } from "@colen/shared";
import { projectsApi } from "@/services/projectsApi";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { TaskTypeIcon } from "./TaskTypeIcon";
import { WorkflowEditor } from "./WorkflowEditor";
import styles from "./workflow.module.css";

export function WorkflowPanel() {
  const { config, update, path, type, setTypeId } = useConfigurationEditor();
  const members = projectsApi.useMembersQuery(path);
  const people = (members.currentData ?? []).map((member) => member.user);
  return (
    <WorkflowTabs config={config} people={people} typeId={type.id} onTypeChange={setTypeId}
      onChange={(typeId, workflow) => update((draft) => {
        const target = draft.types.find((item) => item.id === typeId);
        if (target) target.workflow = workflow;
      })} />
  );
}

export function WorkflowReader({ config }: { config: TaskConfiguration }) {
  const [typeId, setTypeId] = useState(config.types[0].id);
  return <WorkflowTabs config={config} people={[]} typeId={typeId} onTypeChange={setTypeId} />;
}

/** One workflow per task type. */
function WorkflowTabs({ config, people, typeId, onTypeChange, onChange }: {
  config: TaskConfiguration;
  people: Person[];
  typeId: string;
  onTypeChange: (id: string) => void;
  onChange?: (typeId: string, workflow: TaskWorkflow) => void;
}) {
  const t = useTranslations("configuration");
  return (
    <Tabs.Root value={typeId} onValueChange={onTypeChange} className={styles.panel}>
      <header className={styles.heading}>
        <h2>{t("workflow")}</h2>
        <p>{t("workflowDescription")}</p>
      </header>
      <Tabs.List className={styles.tabs} aria-label={t("types")}>
        {config.types.map((item) => (
          <Tabs.Trigger key={item.id} value={item.id} className={styles.tab}>
            <span style={{ color: item.color }} aria-hidden><TaskTypeIcon icon={item.icon} /></span>
            {item.name}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {config.types.map((item) => (
        <Tabs.Content key={item.id} value={item.id} tabIndex={-1}>
          <WorkflowEditor config={config} type={item} people={people}
            onChange={onChange && ((workflow) => onChange(item.id, workflow))} />
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
