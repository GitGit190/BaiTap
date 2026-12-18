import Link from "next/link";
import { useTranslations } from "next-intl";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";

export function ListAssignee({
  name,
  profileId,
}: {
  name?: string;
  profileId?: string | null;
}) {
  const t = useTranslations("tasks");
  return (
    <span className="inline-flex min-w-0 items-center gap-2" title={name}>
      <InitialsAvatar name={name} />
      {name && profileId ? (
        <Link
          className="wrap-anywhere text-(--accent-strong) underline"
          href={`/admin/users/${profileId}`}
          prefetch={false}
        >
          {name}
        </Link>
      ) : (
        <span className={name ? "wrap-anywhere" : "text-(--text-muted)"}>
          {name ?? t("unassigned")}
        </span>
      )}
    </span>
  );
}
