"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { TaskConfiguration } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { configurationApi } from "@/services/configurationApi";

export function ConfigurationMappings({
  path, config, missing, apply,
}: {
  path: string;
  config: TaskConfiguration;
  missing: { types: string[]; statuses: string[] };
  apply: (types: Record<string, string>, statuses: Record<string, string>) => void;
}) {
  const t = useTranslations("configuration");
  const active = configurationApi.useConfigurationQuery(path).currentData?.config;
  const [types, setTypes] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const ready = missing.types.every((id) => !!types[id]) &&
    missing.statuses.every((id) => !!statuses[id]);
  return (
    <section className="panel stack">
      <p>{t("mappingDescription")}</p>
      {!!active?.workflow.transitions.length && !config.workflow.transitions.length && (
        <p role="alert">{t("emptyWorkflowWarning", { count: active.workflow.transitions.length })}</p>
      )}
      {missing.types.map((id) => (
        <Choice key={id}
          label={t("mapType", { name: active?.types.find((item) => item.id === id)?.name ?? id })}
          value={types[id] ?? ""}
          options={config.types.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(value) => setTypes((old) => ({ ...old, [id]: value }))}
        />
      ))}
      {missing.statuses.map((id) => (
        <Choice key={id}
          label={t("mapStatus", { name: active?.statuses.find((item) => item.id === id)?.name ?? id })}
          value={statuses[id] ?? ""}
          options={config.statuses.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(value) => setStatuses((old) => ({ ...old, [id]: value }))}
        />
      ))}
      <button type="button" className="primary" disabled={!ready}
        onClick={() => apply(types, statuses)}>{t("publish")}</button>
    </section>
  );
}
