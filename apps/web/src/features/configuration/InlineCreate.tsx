"use client";
import { useState, type ReactNode } from "react";
import { CheckIcon, Cross2Icon, PlusIcon } from "@radix-ui/react-icons";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { IconTooltip } from "./IconTooltip";
import styles from "./configuration.module.css";

export function InlineCreate({
  label,
  placeholder,
  inputColor,
  onCreate,
  children,
}: {
  label: string;
  placeholder: string;
  inputColor?: string;
  onCreate: (name: string) => void;
  children?: ReactNode;
}) {
  const { t } = useConfigurationEditor();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  function close() {
    setOpen(false);
    setName("");
  }
  if (!open)
    return (
      <button
        type="button"
        className={styles.add}
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        <PlusIcon aria-hidden /> {t("add")}
      </button>
    );
  return (
    <form
      className={styles.create}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (
          next instanceof HTMLElement &&
          (event.currentTarget.contains(next) ||
            next.closest("[data-radix-popper-content-wrapper]"))
        )
          return;
        if (name.trim()) onCreate(name.trim());
        close();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        onCreate(name.trim());
        close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      {children}
      <input
        autoFocus
        style={{ color: inputColor }}
        aria-label={placeholder}
        placeholder={placeholder}
        value={name}
        maxLength={100}
        onChange={(event) => setName(event.target.value)}
      />
      <IconTooltip label={t("create")}>
        <span>
          <button
            type="submit"
            aria-label={t("create")}
            disabled={!name.trim()}
          >
            <CheckIcon aria-hidden />
          </button>
        </span>
      </IconTooltip>
      <IconTooltip label={t("cancel")}>
        <button type="button" aria-label={t("cancel")} onClick={close}>
          <Cross2Icon aria-hidden />
        </button>
      </IconTooltip>
    </form>
  );
}
