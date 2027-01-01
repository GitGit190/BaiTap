"use client";
import { useTranslations } from "next-intl";
import { PlusIcon } from "@radix-ui/react-icons";
import type { ConfigTaskType } from "@colen/shared";
import { TaskTypeIcon } from "./TaskTypeIcon";
import { ConfigurationSavingIndicator } from "./ConfigurationSavingIndicator";
import styles from "./form-editor.module.css";

export function FormLibrary({ types, savingTypeIds = [], open, create }: {
  types: ConfigTaskType[];
  savingTypeIds?: string[];
  open: (id: string) => void;
  create?: () => void;
}) {
  const t = useTranslations("configuration");
  return <section className={styles.library}>
    <div className={styles.heading}>
      <div><h2>{t("forms")}</h2><p>{t("formsDescription")}</p></div>
      {create && <button className="primary" onClick={create}><PlusIcon aria-hidden /> {t("createForm")}</button>}
    </div>
    <h3>{t("projectForms")}</h3>
    <div className={styles.cards}>
      {types.map((type) => (
        <button key={type.id} className={styles.formCard} onClick={() => open(type.id)}>
          <span className={styles.thumbnail} style={{ backgroundColor: type.color ?? "#e4c43a" }} aria-hidden>
            <span className={styles.paper}><i /><i /><i /><i /><i /></span>
          </span>
          <span className={styles.cardName}><TaskTypeIcon icon={type.icon} /> {type.name}
            {savingTypeIds.includes(type.id) && <ConfigurationSavingIndicator />}
          </span>
          <span className={styles.caption}>
            {type.form.some((group) => group.rows.length) ? t("formLayoutReady") : t("emptyForm")}
          </span>
        </button>
      ))}
    </div>
  </section>;
}
