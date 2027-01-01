"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { FileTextIcon, TrashIcon } from "@radix-ui/react-icons";
import MissingFormIcon from "@/assets/icons/task-types/missingForm.svg";
import WorkflowIcon from "@/assets/icons/task-types/missingWorkflow.svg";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { InlineCreate } from "./InlineCreate";
import { TaskIconPicker, type TaskIconName } from "./TaskTypeIcon";
import { ColorPicker } from "./ColorPicker";
import { IconTooltip } from "./IconTooltip";
import { InlineName } from "./InlineName";
import { Modal } from "@/components/ui/Modal";
import styles from "./configuration.module.css";

export function TypesPanel() {
  const {
    t,
    config,
    update,
    setTypeId,
    setImpactTarget,
    showColorImpact,
    usedTypeIds,
  } = useConfigurationEditor();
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
                    href={pathname.replace(/\/project-element$/, "/form")}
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
                    href={pathname.replace(/\/project-element$/, "/workflow")}
                    aria-label={
                      (hasWorkflow ? t("workflow") : t("missingWorkflow")) +
                      " · " +
                      item.name
                    }
                    onClick={() => setTypeId(item.id)}
                  >
                    <WorkflowIcon aria-hidden />
                  </Link>
                </IconTooltip>
                <ColorPicker
                  value={item.color ?? "#64748b"}
                  onChange={(color) => {
                    showColorImpact({ kind: "type", id: item.id });
                    update((draft) => {
                      draft.types.find((entry) => entry.id === item.id)!.color =
                        color;
                    });
                  }}
                />
                <DeleteTypeButton
                  name={item.name}
                  inUse={usedTypeIds.includes(item.id)}
                  lastType={config.types.length === 1}
                  onDelete={() =>
                    update((draft) => {
                      draft.types = draft.types.filter(
                        (entry) => entry.id !== item.id,
                      );
                    })
                  }
                />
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

function DeleteTypeButton({
  name,
  inUse,
  lastType,
  onDelete,
}: {
  name: string;
  inUse: boolean;
  lastType: boolean;
  onDelete: () => void;
}) {
  const { t } = useConfigurationEditor();
  const c = useTranslations("common");
  const [confirming, setConfirming] = useState(false);
  const disabled = inUse || lastType;
  return (
    <>
      <IconTooltip
        label={inUse ? t("typeInUse") : lastType ? t("lastType") : t("remove")}
      >
        <span tabIndex={disabled ? 0 : undefined}>
          <button
            type="button"
            aria-label={t("remove") + " · " + name}
            disabled={disabled}
            onClick={() => setConfirming(true)}
          >
            <TrashIcon aria-hidden />
          </button>
        </span>
      </IconTooltip>
      {confirming && (
        <Modal title={t("remove")} alert close={() => setConfirming(false)}>
          <p>{t("confirmDeleteType", { name })}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="secondary"
              onClick={() => setConfirming(false)}
            >
              {c("cancel")}
            </button>
            <button
              type="button"
              className="secondary destructive"
              disabled={disabled}
              onClick={() => {
                setConfirming(false);
                onDelete();
              }}
            >
              {c("remove")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
