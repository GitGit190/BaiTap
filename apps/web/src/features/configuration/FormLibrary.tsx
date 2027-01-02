"use client";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlusIcon } from "@radix-ui/react-icons";
import type { ConfigTaskType, TaskForm } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { TaskTypeIcon, typeOptions } from "./TaskTypeIcon";
import { ConfigurationSavingIndicator } from "./ConfigurationSavingIndicator";
import styles from "./form-editor.module.css";

export function FormLibrary({ forms, types, savingFormIds = [], open, create }: {
  forms: TaskForm[];
  types: ConfigTaskType[];
  savingFormIds?: string[];
  open: (id: string) => void;
  create?: () => void;
}) {
  const t = useTranslations("configuration");
  const router = useRouter();
  const pathname = usePathname();
  const typeId = useSearchParams().get("type");
  const filter = types.some((type) => type.id === typeId) ? typeId : null;
  const visible = filter ? forms.filter((form) => form.typeId === filter) : forms;
  return <section className={styles.library}>
    <div className={styles.heading}>
      <div><h2>{t("forms")}</h2><p>{t("formsDescription")}</p></div>
      {create && <button className="primary" onClick={create}><PlusIcon aria-hidden /> {t("createForm")}</button>}
    </div>
    <div className={styles.heading}>
      <h3>{t("projectForms")}</h3>
      <Choice label={t("types")} externalLabel value={filter ?? "all"}
        options={[{ value: "all", label: t("allTypes") }, ...typeOptions(types)]}
        onChange={(value) => router.replace(value === "all" ? pathname : pathname + "?type=" + encodeURIComponent(value))} />
    </div>
    {!visible.length && <p className="subtle">{t("noForms")}</p>}
    <div className={styles.cards}>
      {visible.map((form) => {
        const type = types.find((item) => item.id === form.typeId);
        return <button key={form.id} className={styles.formCard} onClick={() => open(form.id)}>
          <span className={styles.thumbnail} style={{ backgroundColor: type?.color ?? "#e4c43a" }} aria-hidden>
            <span className={styles.paper}><i /><i /><i /><i /><i /></span>
          </span>
          <span className={styles.cardName}>{form.name}
            {savingFormIds.includes(form.id) && <ConfigurationSavingIndicator />}
          </span>
          <span className={styles.caption}>
            <TaskTypeIcon icon={type?.icon} /> {type?.name} · {t("fieldCount", { count: form.fields.length })}
          </span>
        </button>;
      })}
    </div>
  </section>;
}
