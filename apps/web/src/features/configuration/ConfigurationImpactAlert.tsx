"use client";
import { useEffect, useId } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { TaskConfiguration } from "@colen/shared";
import {
  configurationApi,
  type ConfigurationTarget,
} from "@/services/configurationApi";
import { useConfigurationEditor } from "./ConfigurationProvider";
import styles from "./configuration.module.css";

export function ConfigurationImpactAlert({
  target,
}: {
  target: ConfigurationTarget;
}) {
  const { path, config } = useConfigurationEditor();
  return (
    <aside role="alert" className={styles.impactAlert}>
      <ImpactDetails path={path} target={target} types={config.types} />
    </aside>
  );
}

export function ConfigurationImpactToast({
  target,
}: {
  target: ConfigurationTarget;
}) {
  const { path, config } = useConfigurationEditor();
  const id = useId();
  const { kind, id: targetId } = target;

  useEffect(() => {
    toast.custom(
      () => (
        <aside className={styles.impactToast} role="status">
          <ImpactDetails
            path={path}
            target={{ kind, id: targetId }}
            types={config.types}
          />
        </aside>
      ),
      { id, duration: Infinity, unstyled: true },
    );
  }, [id, path, kind, targetId, config.types]);

  useEffect(
    () => () => {
      toast.dismiss(id);
    },
    [id],
  );
  return null;
}

function ImpactDetails({
  path,
  target,
  types,
}: {
  path: string;
  target: ConfigurationTarget;
  types: TaskConfiguration["types"];
}) {
  const t = useTranslations("configuration");
  const impact = configurationApi.useConfigurationTargetImpactQuery({
    path,
    target,
  });
  const forms = new Map(
    (impact.currentData?.forms ?? []).map((form) => [form.typeId, form.name]),
  );
  if (target.kind === "field") {
    for (const type of types)
      if (
        type.form.some((group) =>
          group.rows.some((row) => row.includes(target.id)),
        )
      )
        forms.set(type.id, type.name);
  }
  return (
    <>
      <strong>{t("impact")}</strong>
      {impact.isFetching && !impact.currentData ? (
        <p>{t("impactLoading")}</p>
      ) : impact.isError ? (
        <p>{t("impactError")}</p>
      ) : (
        impact.currentData && (
          <>
            {target.kind === "field" && (
              <div>
                <p>
                  {t("affectedForms")} · {forms.size}
                </p>
                {!!forms.size && (
                  <ul>
                    {[...forms].map(([id, name]) => (
                      <li key={id}>{name}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <p>
              {t("affectedTasks")} · {impact.currentData.taskCount}
            </p>
            {!!impact.currentData.tasks.length && (
              <ul>
                {impact.currentData.tasks.map((task) => (
                  <li key={task.id}>
                    {task.code} · {task.title}
                  </li>
                ))}
              </ul>
            )}
            {impact.currentData.taskCount > impact.currentData.tasks.length && (
              <p>{t("impactLimited")}</p>
            )}
          </>
        )
      )}
    </>
  );
}
