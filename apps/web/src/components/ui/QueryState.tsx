import { useTranslations } from "next-intl";
export function QueryState({
  query,
}: {
  query: { error?: unknown; refetch: () => unknown };
}) {
  const t = useTranslations("common"),
    p = useTranslations("projects");
  const status = (query.error as { status?: number })?.status;
  if (query.error)
    return (
      <div className="empty" role="alert">
        {status === 403 || status === 404 ? p("noAccess") : t("offline")}{" "}
        <button className="secondary" onClick={() => query.refetch()}>
          {t("retry")}
        </button>
      </div>
    );
  return <div className="skeleton" role="status" aria-label={t("loading")} />;
}
