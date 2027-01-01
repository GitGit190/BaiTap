"use client";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { WorkflowEditor } from "./WorkflowEditor";

export function WorkflowPanel() {
  const { config, update } = useConfigurationEditor();
  return (
    <div className="stack">
      <WorkflowEditor
        config={config}
        onChange={(workflow) => update((draft) => { draft.workflow = workflow; })}
      />
    </div>
  );
}
