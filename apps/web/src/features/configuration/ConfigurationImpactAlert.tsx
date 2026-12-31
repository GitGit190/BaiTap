"use client";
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
  const { t, path, config } = useConfigurationEditor();
  const impact = configurationApi.useConfigurationTargetImpactQuery({
    path,
    target,
  });
  const forms = new Map(
    (impact.currentData?.forms ?? []).map((form) => [form.typeId, form.name]),
  );
  if (target.kind === "field") {
    for (const type of config.types)
      if (
        type.form.some((group) =>
          group.rows.some((row) => row.includes(target.id)),
        )
      )
        forms.set(type.id, type.name);
  }
  return (
    <aside role="alert" className={styles.impactAlert}>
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
    </aside>
  );
}
