"use client";
import { useState } from "react";
import type { ConfigTaskType } from "@colen/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileTextIcon,
  Pencil1Icon,
  Share2Icon,
  TrashIcon,
} from "@radix-ui/react-icons";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { InlineCreate } from "./InlineCreate";
import { TaskIconChoice, TaskTypeIcon } from "./TaskTypeIcon";
import styles from "./configuration.module.css";

export function TypesPanel() {
  const { t, config, update, type, setTypeId } = useConfigurationEditor();
  const [editing, setEditing] = useState("");
  const pathname = usePathname();
  const [icon, setIcon] = useState<NonNullable<ConfigTaskType["icon"]>>("task");
  const [color, setColor] = useState("#64748b");
  return (
    <section className={styles.section}>
      <h2>{t("types")}</h2>
      <p>{t("typeDescription")}</p>
      <ul className={styles.list}>
        {config.types.map((item) => (
          <li key={item.id}>
            <div className={styles.row}>
              <TaskTypeIcon icon={item.icon} color={item.color} />
              <button
                className={styles.name}
                type="button"
                onClick={() => setEditing(editing === item.id ? "" : item.id)}
              >
                {item.name}
              </button>
              <Link
                href={pathname + "/form"}
                title={t("form")}
                aria-label={t("form") + " · " + item.name}
                onClick={() => setTypeId(item.id)}
              >
                <FileTextIcon />
              </Link>
              <Link
                href={pathname + "/workflow"}
                title={t("workflow")}
                aria-label={t("workflow") + " · " + item.name}
                onClick={() => setTypeId(item.id)}
              >
                <Share2Icon />
              </Link>
              <button
                type="button"
                aria-label={t("edit") + " · " + item.name}
                onClick={() => setEditing(editing === item.id ? "" : item.id)}
              >
                <Pencil1Icon />
              </button>
            </div>
            {editing === item.id && (
              <div className={styles.details}>
                <label>
                  {t("name")}
                  <input
                    value={item.name}
                    maxLength={100}
                    onChange={(event) =>
                      update((draft) => {
                        draft.types.find(
                          (entry) => entry.id === item.id,
                        )!.name = event.target.value;
                      })
                    }
                  />
                </label>
                <label>
                  {t("taskIcon")}
                  <TaskIconChoice
                    value={item.icon ?? "task"}
                    onChange={(icon) =>
                      update((draft) => {
                        draft.types.find(
                          (entry) => entry.id === item.id,
                        )!.icon = icon;
                      })
                    }
                  />
                </label>
                <label>
                  {t("color")}
                  <input
                    type="color"
                    value={item.color ?? "#64748b"}
                    onChange={(event) =>
                      update((draft) => {
                        draft.types.find(
                          (entry) => entry.id === item.id,
                        )!.color = event.target.value;
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  className="secondary"
                  disabled={config.types.length === 1}
                  onClick={() => {
                    update((draft) => {
                      draft.types = draft.types.filter(
                        (entry) => entry.id !== item.id,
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
        label={t("addType")}
        placeholder={t("typeName")}
        onCreate={(name) => {
          const id = newId();
          update((draft) => {
            draft.types.push({
              ...structuredClone(type),
              id,
              name,
              icon,
              color,
            });
          });
          setTypeId(id);
          setEditing(id);
          setIcon("task");
          setColor("#64748b");
        }}
      >
        <TaskIconChoice value={icon} onChange={setIcon} />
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
