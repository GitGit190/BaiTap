import { Tooltip } from "radix-ui";
import { useTranslations } from "next-intl";

export function StartSprintButton({
  activeName,
  pending,
  onStart,
}: {
  activeName?: string;
  pending: boolean;
  onStart: () => void;
}) {
  const t = useTranslations("sprints");
  const button = (
    <button
      type="button"
      className="secondary"
      disabled={!!activeName || pending}
      onClick={onStart}
    >
      {t("start")}
    </button>
  );
  if (!activeName) return button;

  return (
    <Tooltip.Provider>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <span
            tabIndex={0}
            className="inline-flex cursor-not-allowed [&>button]:pointer-events-none"
          >
            {button}
          </span>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            sideOffset={6}
            collisionPadding={12}
            className="menu max-w-[min(20rem,calc(100vw-24px))] px-3 py-2 text-sm wrap-anywhere text-(--danger)"
          >
            {t("startBlockedByActiveSprint", { name: activeName })}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
