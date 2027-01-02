import { useTranslations } from "next-intl";
import { permission, presets, type Permission } from "@colen/shared";
import { Check, Choice } from "@/components/ui/Controls";
import type { Member } from "@/services/projectsApi";

/** Chooses a role preset and fine-tunes its permissions. */
export function PermissionFields({
  preset,
  permissions,
  onChange,
  roleLocked = false,
  isLocked = () => false,
  note,
}: {
  preset: Member["preset"];
  permissions: Permission[];
  onChange: (preset: Member["preset"], permissions: Permission[]) => void;
  roleLocked?: boolean;
  isLocked?: (key: Permission) => boolean;
  note?: string;
}) {
  const t = useTranslations("projects"),
    p = useTranslations("permissions");
  return (
    <>
      <Choice
        label={t("role")}
        disabled={roleLocked}
        value={preset}
        options={[
          { value: "BASE_MEMBER", label: t("base") },
          { value: "MANAGER", label: t("manager") },
        ]}
        onChange={(value) => {
          const next = value === "MANAGER" ? "MANAGER" : "BASE_MEMBER";
          onChange(next, presets[next]);
        }}
      />
      {note && <small className="subtle">{note}</small>}
      <div className="check-grid">
        {permission.options.map((key) => (
          <Check
            key={key}
            label={p(key)}
            checked={permissions.includes(key)}
            disabled={isLocked(key)}
            onChange={(checked) =>
              onChange(
                preset,
                checked
                  ? [...permissions, key]
                  : permissions.filter((item) => item !== key),
              )
            }
          />
        ))}
      </div>
    </>
  );
}
