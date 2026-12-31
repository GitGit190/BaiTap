"use client";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor } from "./ConfigurationProvider";

export function TypeSelector() {
  const { t, config, type, setTypeId, setPreview } = useConfigurationEditor();
  return (
    <Choice
      label={t("types")}
      value={type.id}
      options={config.types.map((x) => ({
        value: x.id,
        label: x.name,
        textColor: x.color,
      }))}
      onChange={(id) => {
        setTypeId(id);
        setPreview(false);
      }}
    />
  );
}
