import Link from "next/link";
import { useTranslations } from "next-intl";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { OverflowText } from "./OverflowText";

export function ListAssignee({
  name,
  profileId,
  avatarSize = 16,
}: {
  name?: string;
  profileId?: string | null;
  avatarSize?: number;
}) {
  const t = useTranslations("tasks");
  return (
    <span className="list-identity">
      <InitialsAvatar name={name} size={avatarSize} />
      {name && profileId ? (
        <Link
          className="list-identity-name text-accent-strong underline"
          href={`/admin/users/${profileId}`}
          prefetch={false}
        >
          <OverflowText text={name} />
        </Link>
      ) : (
        <span className={`list-identity-name ${name ? "" : "text-text-muted"}`}>
          <OverflowText text={name ?? t("unassigned")} />
        </span>
      )}
    </span>
  );
}
