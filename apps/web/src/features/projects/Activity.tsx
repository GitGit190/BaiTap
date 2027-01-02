import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { QueryState } from "@/components/ui/QueryState";
import type { ProjectScope } from "@/layouts/Workspace";
import { projectsApi } from "@/services/projectsApi";

export function Activity({ projectApiPath }: ProjectScope) {
  const t = useTranslations("projects"),
    locale = useLocale();
  const [action, setAction] = useState(""),
    [actor, setActor] = useState(""),
    [page, setPage] = useState(1);
  const logsQuery = projectsApi.useAuditQuery({
    url: projectApiPath + "/audit-logs",
    params: { action: action || undefined, actorId: actor || undefined, page },
  });
  const logs = logsQuery.currentData;
  return (
    <>
      <div className="toolbar">
        <input
          aria-label={t("action")}
          placeholder={t("action")}
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
        />
        <input
          aria-label={t("actor")}
          placeholder={t("actor")}
          value={actor}
          onChange={(e) => {
            setActor(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <div className="panel rows">
        {logsQuery.error || !logs ? (
          <QueryState query={logsQuery} />
        ) : (
          logs.items.map((l) => (
            <details key={l.id}>
              <summary>
                {new Date(l.at).toLocaleString(locale, {
                  timeZone: "Asia/Ho_Chi_Minh",
                })}{" "}
                · {l.action} · {l.actorId}
              </summary>
              <pre>
                {JSON.stringify({ before: l.before, after: l.after }, null, 2)}
              </pre>
            </details>
          ))
        )}
      </div>
      <div className="toolbar">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          {t("previous")}
        </button>
        {page}
        <button
          disabled={page >= (logs?.meta.totalPages ?? 0)}
          onClick={() => setPage(page + 1)}
        >
          {t("next")}
        </button>
      </div>
    </>
  );
}
