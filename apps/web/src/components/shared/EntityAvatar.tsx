"use client";
import { useState } from "react";
import { CheckIcon, Pencil1Icon } from "@radix-ui/react-icons";
import { useTranslations } from "next-intl";
import { avatarIds, type AvatarId } from "@colen/shared";
import { Modal } from "@/components/ui/Modal";
import { useWrite } from "@/hooks/useWrite";
import { SystemAvatar } from "./SystemAvatar";

export function EntityAvatar({
  avatarId,
  name,
  url,
  canEdit,
  size = 36,
}: {
  avatarId: AvatarId;
  name: string;
  url: string;
  canEdit: boolean;
  size?: number;
}) {
  const t = useTranslations("projects");
  const [open, setOpen] = useState(false);
  const { write, isLoading } = useWrite();

  async function choose(nextAvatarId: AvatarId) {
    if (nextAvatarId === avatarId) {
      setOpen(false);
      return;
    }
    await write(
      { url, method: "PATCH", data: { avatarId: nextAvatarId } },
      () => setOpen(false),
    );
  }

  if (!canEdit) return <SystemAvatar avatarId={avatarId} size={size} />;

  return (
    <>
      <button
        type="button"
        className="entity-avatar-trigger"
        aria-label={t("changeAvatar", { name })}
        title={t("changeAvatar", { name })}
        onClick={() => setOpen(true)}
      >
        <SystemAvatar avatarId={avatarId} size={size} />
        <span className="entity-avatar-edit-icon" aria-hidden="true">
          <Pencil1Icon />
        </span>
      </button>
      {open && (
        <Modal title={t("selectAvatar")} close={() => setOpen(false)}>
          <p className="subtle mb-3">{t("systemAvatarsOnly")}</p>
          <div className="system-avatar-grid" aria-label={t("selectAvatar")}>
            {avatarIds.map((id, index) => {
              const selected = id === avatarId;
              return (
                <button
                  key={id}
                  type="button"
                  className="system-avatar-option"
                  aria-label={t("avatarOption", { number: index + 1 })}
                  aria-pressed={selected}
                  disabled={isLoading}
                  onClick={() => void choose(id as AvatarId)}
                >
                  <SystemAvatar avatarId={id as AvatarId} size={36} />
                  {selected && (
                    <span className="system-avatar-selected" aria-hidden="true">
                      <CheckIcon />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Modal>
      )}
    </>
  );
}
