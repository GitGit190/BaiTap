"use client";
import { useState } from "react";
import { GearIcon, TrashIcon } from "@radix-ui/react-icons";
import { withoutStatus } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { InlineCreate } from "./InlineCreate";
import { ColorPicker } from "./ColorPicker";
import { IconTooltip } from "./IconTooltip";
import { InlineName } from "./InlineName";
import styles from "./configuration.module.css";

export function StatusesPanel() {
  const { t, config, update, setImpactTarget, showColorImpact } =
    useConfigurationEditor();
  const [editing, setEditing] = useState("");
  const [color, setColor] = useState("#64748b");
  return (
    <section className={styles.section}>
      <h2>{t("statuses")}</h2>
      <p>{t("statusDescription")}</p>
      <ul className={styles.list}>
        {config.statuses.map((status) => (
          <li key={status.id}>
            <div className={styles.row}>
              <ColorPicker
                value={status.color}
                onChange={(color) => {
                  showColorImpact({ kind: "status", id: status.id });
                  update((draft) => {
                    draft.statuses.find(
                      (item) => item.id === status.id,
                    )!.color = color;
                  });
                }}
              />
              <InlineName
                target={{ kind: "status", id: status.id }}
                value={status.name}
                onChange={(name) =>
                  update((draft) => {
                    draft.statuses.find(
                      (entry) => entry.id === status.id,
                    )!.name = name;
                  })
                }
              />
              <IconTooltip label={t("statusDetails")}>
                <button
                  type="button"
                  aria-label={t("statusDetails") + " · " + status.name}
                  aria-expanded={editing === status.id}
                  onClick={() => {
                    setEditing(editing === status.id ? "" : status.id);
                    setImpactTarget(
                      editing === status.id
                        ? null
                        : { kind: "status", id: status.id },
                    );
                  }}
                >
                  <GearIcon aria-hidden="true" />
                </button>
              </IconTooltip>
            </div>
            {editing === status.id && (
              <div className={styles.details}>
                <Choice
                  label={t("category")}
                  value={status.category}
                  options={["todo", "progress", "done"].map((value) => ({
                    value,
                    label: t(value),
                  }))}
                  onChange={(value) =>
                    update((draft) => {
                      draft.statuses.find(
                        (item) => item.id === status.id,
                      )!.category = value as typeof status.category;
                    })
                  }
                />
                <button
                  type="button"
                  className="secondary"
                  disabled={
                    config.statuses.length === 1 ||
                    config.types.some((type) => type.workflow.initialStatusId === status.id)
                  }
                  onClick={() => {
                    update((draft) => {
                      draft.statuses = draft.statuses.filter(
                        (item) => item.id !== status.id,
                      );
                      for (const type of draft.types)
                        type.workflow = withoutStatus(type.workflow, status.id);
                    });
                    setEditing("");
                  }}
                >
                  <TrashIcon aria-hidden="true" /> {t("remove")}
                </button>
                <small className="subtle">
                  {t(config.types.some((type) => type.workflow.initialStatusId === status.id)
                    ? "initialLocked" : "deleteStatusHint")}
                </small>
              </div>
            )}
          </li>
        ))}
      </ul>
      <InlineCreate
        label={t("addStatus")}
        placeholder={t("statusName")}
        onCreate={(name) => {
          const id = newId();
          update((draft) => {
            draft.statuses.push({ id, name, color, category: "todo" });
          });
          setEditing(id);
          setColor("#64748b");
        }}
      >
        <ColorPicker value={color} onChange={setColor} />
      </InlineCreate>
    </section>
  );
}
