"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileTextIcon, TrashIcon } from "@radix-ui/react-icons";
import WorkflowIcon from "@/assets/icons/task-types/workflow.svg";
import MissingFormIcon from "@/assets/icons/task-types/missingForm.svg";
import MissingWorkflowIcon from "@/assets/icons/task-types/missingWorkflow.svg";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { InlineCreate } from "./InlineCreate";
import { TaskIconPicker, type TaskIconName } from "./TaskTypeIcon";
import { ColorPicker } from "./ColorPicker";
import { IconTooltip } from "./IconTooltip";
import { InlineName } from "./InlineName";
import styles from "./configuration.module.css";

export function TypesPanel() {
  const { t, config, update, setTypeId, setImpactTarget } =
    useConfigurationEditor();
  const pathname = usePathname();
  const [icon, setIcon] = useState<TaskIconName>("checkCircled");
  const [color, setColor] = useState("#64748b");
  const firstStatus = config.statuses[0].id;
  return (
    <section className={styles.section}>
      <h2>{t("types")}</h2>
      <p>{t("typeDescription")}</p>
      <ul className={styles.list}>
        {config.types.map((item) => {
          const hasForm = item.form.some((group) => group.rows.length > 0);
          const hasWorkflow = item.workflow.transitions.length > 0;
          return (
            <li key={item.id}>
              <div className={styles.row}>
                <TaskIconPicker
                  icon={item.icon}
                  color={item.color}
                  onOpenChange={(open) =>
                    setImpactTarget(open ? { kind: "type", id: item.id } : null)
                  }
                  onChange={(icon) =>
                    update((draft) => {
                      draft.types.find((entry) => entry.id === item.id)!.icon =
                        icon;
                    })
                  }
                />
                <InlineName
                  target={{ kind: "type", id: item.id }}
                  color={item.color}
                  value={item.name}
                  onChange={(name) =>
                    update((draft) => {
                      draft.types.find((entry) => entry.id === item.id)!.name =
                        name;
                    })
                  }
                />
                <IconTooltip label={hasForm ? t("form") : t("missingForm")}>
                  <Link
                    href={pathname + "/form"}
                    aria-label={
                      (hasForm ? t("form") : t("missingForm")) +
                      " · " +
                      item.name
                    }
                    onClick={() => setTypeId(item.id)}
                  >
                    {hasForm ? (
                      <FileTextIcon aria-hidden />
                    ) : (
                      <MissingFormIcon aria-hidden />
                    )}
                  </Link>
                </IconTooltip>
                <IconTooltip
                  label={hasWorkflow ? t("workflow") : t("missingWorkflow")}
                >
                  <Link
                    href={pathname + "/workflow"}
                    aria-label={
                      (hasWorkflow ? t("workflow") : t("missingWorkflow")) +
                      " · " +
                      item.name
                    }
                    onClick={() => setTypeId(item.id)}
                  >
                    {hasWorkflow ? (
                      <WorkflowIcon aria-hidden />
                    ) : (
                      <MissingWorkflowIcon aria-hidden />
                    )}
                  </Link>
                </IconTooltip>
                <ColorPicker
                  value={item.color ?? "#64748b"}
                  onOpenChange={(open) =>
                    setImpactTarget(open ? { kind: "type", id: item.id } : null)
                  }
                  onChange={(color) =>
                    update((draft) => {
                      draft.types.find((entry) => entry.id === item.id)!.color =
                        color;
                    })
                  }
                />
                <IconTooltip
                  label={
                    config.types.length === 1 ? t("lastType") : t("remove")
                  }
                >
                  <span tabIndex={config.types.length === 1 ? 0 : undefined}>
                    <button
                      type="button"
                      aria-label={t("remove") + " · " + item.name}
                      disabled={config.types.length === 1}
                      onClick={() =>
                        update((draft) => {
                          draft.types = draft.types.filter(
                            (entry) => entry.id !== item.id,
                          );
                        })
                      }
                    >
                      <TrashIcon aria-hidden />
                    </button>
                  </span>
                </IconTooltip>
              </div>
            </li>
          );
        })}
      </ul>
      <InlineCreate
        label={t("addType")}
        placeholder={t("typeName")}
        inputColor={color}
        onCreate={(name) => {
          const id = newId();
          update((draft) => {
            draft.types.push({
              id,
              name,
              icon,
              color,
              form: [],
              workflow: {
                initialStatusId: firstStatus,
                statusIds: [firstStatus],
                positions: {},
                transitions: [],
              },
            });
          });
          setTypeId(id);
          setIcon("checkCircled");
          setColor("#64748b");
        }}
      >
        <TaskIconPicker icon={icon} color={color} onChange={setIcon} />
        <ColorPicker value={color} onChange={setColor} />
      </InlineCreate>
    </section>
  );
}
