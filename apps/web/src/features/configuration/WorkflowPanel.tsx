"use client";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { TypeSelector } from "./TypeSelector";
import { WorkflowEditor } from "./WorkflowEditor";
import { ConfigurationImpactAlert } from "./ConfigurationImpactAlert";

export function WorkflowPanel() {
  const { config, type, updateType } = useConfigurationEditor();
  return (
    <div className="stack">
      <TypeSelector />
      <ConfigurationImpactAlert target={{ kind: "type", id: type.id }} />
      <WorkflowEditor
        key={type.id}
        config={config}
        type={type}
        onChange={updateType}
      />
    </div>
  );
}
