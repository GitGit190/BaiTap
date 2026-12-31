"use client";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { Choice } from "@/components/ui/Controls";

export function StatusesPanel() {
  const { t, config, update } = useConfigurationEditor();
  return (
    <div className="panel stack">
      {config.statuses.map((s) => (
        <div key={s.id} className="panel stack">
          <label>
            {t("name")}
            <input
              value={s.name}
              onChange={(e) =>
                update((d) => {
                  d.statuses.find((x) => x.id === s.id)!.name = e.target.value;
                })
              }
            />
          </label>
          <label>
            {t("color")}
            <input
              type="color"
              value={s.color}
              onChange={(e) =>
                update((d) => {
                  d.statuses.find((x) => x.id === s.id)!.color = e.target.value;
                })
              }
            />
          </label>
          <Choice
            label={t("category")}
            value={s.category}
            options={["todo", "progress", "done"].map((v) => ({
              value: v,
              label: t(v),
            }))}
            onChange={(v) =>
              update((d) => {
                d.statuses.find((x) => x.id === s.id)!.category =
                  v as typeof s.category;
              })
            }
          />
          <button
            className="secondary"
            disabled={
              config.statuses.length === 1 ||
              config.types.some((x) => x.workflow.statusIds.includes(s.id))
            }
            onClick={() =>
              update((d) => {
                d.statuses = d.statuses.filter((x) => x.id !== s.id);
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
          update((d) =>
            d.statuses.push({
              id: newId(),
              name: t("statuses"),
              color: "#64748b",
              category: "todo",
            }),
          )
        }
      >
        {t("add")}
      </button>
    </div>
  );
}
