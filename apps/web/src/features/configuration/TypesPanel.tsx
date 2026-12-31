"use client";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";

export function TypesPanel() {
  const { t, config, update, type } = useConfigurationEditor();
  return (
    <div className="panel stack">
      {config.types.map((item) => (
        <div key={item.id} className="toolbar">
          <input
            aria-label={t("name")}
            value={item.name}
            onChange={(e) =>
              update((d) => {
                d.types.find((x) => x.id === item.id)!.name = e.target.value;
              })
            }
          />
          <button
            className="secondary"
            disabled={config.types.length === 1}
            onClick={() =>
              update((d) => {
                d.types = d.types.filter((x) => x.id !== item.id);
              })
            }
          >
            {t("remove")}
          </button>
        </div>
      ))}
      <button
        className="secondary"
        onClick={() =>
          update((d) => {
            d.types.push({
              ...structuredClone(type),
              id: newId(),
              name: t("types"),
            });
          })
        }
      >
        {t("add")}
      </button>
    </div>
  );
}
