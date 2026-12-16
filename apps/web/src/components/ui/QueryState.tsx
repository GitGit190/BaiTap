import { useTranslations } from "next-intl";
import { ContentSkeleton, type SkeletonView } from "./Skeleton";
export function QueryState({
  query,
  view,
}: {
  view?: SkeletonView;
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
  return <ContentSkeleton view={view} />;
}
