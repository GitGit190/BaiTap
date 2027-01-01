"use client";
import { createContext, useContext, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formDefaults, type TaskConfiguration } from "@colen/shared";
import { ArrowLeftIcon } from "@radix-ui/react-icons";
import { QueryState } from "@/components/ui/QueryState";
import { configurationApi } from "@/services/configurationApi";
import { ConfigurationOverview } from "./ConfigurationOverview";
import { FormPanel } from "./FormPanel";
import { WorkflowPanel } from "./WorkflowPanel";
import { TaskTypeIcon } from "./TaskTypeIcon";
import { FieldTypeIcon } from "./FieldTypeIcon";
import { FormLibrary } from "./FormLibrary";
import { ConfiguredFields } from "./ConfiguredFields";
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

  if (section === "workflow") return (
    <section className="panel stack">
      <h2>{t("workflow")}</h2>
      <ul className={styles.list}>
        {config.statuses.map((status) => <li key={status.id}>{status.name}</li>)}
      </ul>
      <h3>{t("transition")}</h3>
      <ul className={styles.list}>
        {config.workflow.transitions.map((edge) => (
          <li key={edge.id}>{statusName(edge.from)} → {statusName(edge.to)}</li>
        ))}
      </ul>
    </section>
  );
  return <ReadOnlyForms config={config} />;
}

function ReadOnlyForms({ config }: { config: TaskConfiguration }) {
  const t = useTranslations("configuration");
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const type = config.types.find((item) => item.id === params.get("form"));
  if (!type) return <FormLibrary types={config.types}
    open={(id) => router.push(pathname + "?form=" + encodeURIComponent(id))} />;
  return <section className="stack">
    <button className="secondary" onClick={() => router.push(pathname)}>
      <ArrowLeftIcon aria-hidden /> {t("forms")}
    </button>
    <h2>{type.name}</h2>
    <ConfiguredFields config={config} type={type} values={formDefaults(config, type)}
      people={[]} disabled onChange={() => {}} />
  </section>;
}
