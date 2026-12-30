import type { AvatarId } from "@colen/shared";
import { SystemAvatarGraphic } from "@/assets/avatars";

export function SystemAvatar({
  avatarId,
  size = 36,
}: {
  avatarId: AvatarId;
  size?: number;
}) {
  return (
    <SystemAvatarGraphic
      avatarId={avatarId}
      className="entity-avatar"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    />
  );
}
