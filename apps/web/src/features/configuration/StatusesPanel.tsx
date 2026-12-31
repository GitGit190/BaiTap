"use client";
import { useState } from "react";
import { CircleIcon, Pencil1Icon, TrashIcon } from "@radix-ui/react-icons";
import { Choice } from "@/components/ui/Controls";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { InlineCreate } from "./InlineCreate";
import styles from "./configuration.module.css";

export function StatusesPanel() {
  const { t, config, update } = useConfigurationEditor();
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
              <CircleIcon aria-hidden style={{ color: status.color }} />
              <button
                type="button"
                className={styles.name}
                onClick={() =>
                  setEditing(editing === status.id ? "" : status.id)
                }
              >
                {status.name}
              </button>
              <button
                type="button"
                aria-label={t("edit") + " · " + status.name}
                onClick={() =>
                  setEditing(editing === status.id ? "" : status.id)
                }
              >
                <Pencil1Icon />
              </button>
            </div>
            {editing === status.id && (
              <div className={styles.details}>
                <label>
                  {t("name")}
                  <input
                    value={status.name}
                    maxLength={100}
                    onChange={(event) =>
                      update((draft) => {
                        draft.statuses.find(
                          (item) => item.id === status.id,
                        )!.name = event.target.value;
                      })
                    }
                  />
                </label>
                <label>
                  {t("color")}
                  <input
                    type="color"
                    value={status.color}
                    onChange={(event) =>
                      update((draft) => {
                        draft.statuses.find(
                          (item) => item.id === status.id,
                        )!.color = event.target.value;
                      })
                    }
                  />
                </label>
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
                    config.types.some((type) =>
                      type.workflow.statusIds.includes(status.id),
                    )
                  }
                  onClick={() => {
                    update((draft) => {
                      draft.statuses = draft.statuses.filter(
                        (item) => item.id !== status.id,
                      );
                    });
                    setEditing("");
                  }}
                >
                  <TrashIcon /> {t("remove")}
                </button>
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
        <input
          type="color"
          aria-label={t("color")}
          value={color}
          onChange={(event) => setColor(event.target.value)}
        />
      </InlineCreate>
    </section>
  );
}
