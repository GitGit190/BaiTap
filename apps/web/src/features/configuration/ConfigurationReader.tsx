"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { TaskConfiguration } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { QueryState } from "@/components/ui/QueryState";
import { configurationApi } from "@/services/configurationApi";
import { ConfigurationOverview } from "./ConfigurationOverview";
import { FormPanel } from "./FormPanel";
import { WorkflowPanel } from "./WorkflowPanel";
import { TaskTypeIcon } from "./TaskTypeIcon";
import { FieldTypeIcon } from "./FieldTypeIcon";
import styles from "./configuration.module.css";

const ReaderContext = createContext<TaskConfiguration | null>(null);

export function ConfigurationReader({
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
  const query = configurationApi.useConfigurationQuery(path);
  const t = useTranslations("common");
  if (query.error || !query.currentData) return <QueryState query={query} />;
  if (!query.currentData.config) return <p className="subtle">{t("empty")}</p>;
  return (
    <ReaderContext.Provider value={query.currentData.config}>
      {children}
    </ReaderContext.Provider>
  );
}

type Section = "projectElement" | "form" | "workflow";

export function ConfigurationSection({ section }: { section: Section }) {
  const config = useContext(ReaderContext);
  if (config) return <ReadOnlySection config={config} section={section} />;
  if (section === "projectElement") return <ConfigurationOverview />;
  return section === "form" ? <FormPanel /> : <WorkflowPanel />;
}

function ReadOnlySection({
  config,
  section,
}: {
  config: TaskConfiguration;
  section: Section;
}) {
  const t = useTranslations("configuration");
  const [typeId, setTypeId] = useState(config.types[0].id);
  const type =
    config.types.find((item) => item.id === typeId) ?? config.types[0];
  const fieldName = (id: string) =>
    config.fields.find((field) => field.id === id)?.name ?? id;
  const statusName = (id: string) =>
    config.statuses.find((status) => status.id === id)?.name ?? id;

  if (section === "projectElement") {
    return (
      <div className={styles.overview}>
        <section className={styles.section}>
          <h2>{t("types")}</h2>
          <ul className={styles.list}>
            {config.types.map((item) => (
              <li className={styles.row} key={item.id}>
                <span className="inline-flex" style={{ color: item.color }}>
                  <TaskTypeIcon icon={item.icon} />
                </span>
                {item.name}
              </li>
            ))}
          </ul>
        </section>
        <section className={styles.section}>
          <h2>{t("fields")}</h2>
          <ul className={styles.list}>
            {config.fields.map((field) => (
              <li className={styles.row} key={field.id}>
                <FieldTypeIcon type={field.type} />
                {field.name} · {t(field.type)}
              </li>
            ))}
          </ul>
        </section>
        <section className={styles.section}>
          <h2>{t("statuses")}</h2>
          <ul className={styles.list}>
            {config.statuses.map((status) => (
              <li className={styles.row} key={status.id}>
                <span
                  className="size-3 rounded-full"
                  style={{ backgroundColor: status.color }}
                  aria-hidden
                />
                {status.name}
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  return (
    <div className="stack">
      <Choice
        label={t("types")}
        value={type.id}
        options={config.types.map((item) => ({
          value: item.id,
          label: item.name,
        }))}
        onChange={setTypeId}
      />
      {section === "form" ? (
        type.form.map((group) => (
          <section className="panel stack" key={group.id}>
            <h2>{group.name}</h2>
            {group.rows.map((row, index) => (
              <div className="toolbar" key={index}>
                {row.map((id) => (
                  <span className="secondary" key={id}>
                    {fieldName(id)}
                  </span>
                ))}
              </div>
            ))}
          </section>
        ))
      ) : (
        <section className="panel stack">
          <h2>{t("workflow")}</h2>
          <ul className={styles.list}>
            {type.workflow.statusIds.map((id) => (
              <li key={id}>{statusName(id)}</li>
            ))}
          </ul>
          <h3>{t("transition")}</h3>
          <ul className={styles.list}>
            {type.workflow.transitions.map((edge) => (
              <li key={edge.id}>
                {statusName(edge.from)} → {statusName(edge.to)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
