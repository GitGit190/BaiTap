"use client";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { TypeSelector } from "./TypeSelector";
import { WorkflowEditor } from "./WorkflowEditor";

export function WorkflowPanel() {
  const { config, type, updateType } = useConfigurationEditor();
  return (
    <div className="stack">
      <TypeSelector />
      <WorkflowEditor
        key={type.id}
        config={config}
        type={type}
        onChange={updateType}
      />
    </div>
  );
}
