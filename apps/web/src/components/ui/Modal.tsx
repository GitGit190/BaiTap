"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { Cross2Icon } from "@radix-ui/react-icons";
import { useTranslations } from "next-intl";
export function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  drawer?: boolean;
}) {
  const t = useTranslations("common");
  const [previous] = useState(() =>
    typeof document !== "undefined" ? document.activeElement : null,
  );
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content
          className={drawer ? "modal drawer" : "modal"}
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            if (previous instanceof HTMLElement && previous.isConnected) {
              e.preventDefault();
              previous.focus();
            }
          }}
        >
          <div className="section-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label={t("close")}>
              <Cross2Icon />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
