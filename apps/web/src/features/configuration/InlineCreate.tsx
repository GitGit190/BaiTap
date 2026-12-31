"use client";
import { useState, type ReactNode } from "react";
import { CheckIcon, Cross2Icon, PlusIcon } from "@radix-ui/react-icons";
import { useConfigurationEditor } from "./ConfigurationProvider";
import styles from "./configuration.module.css";

export function InlineCreate({
  label,
  placeholder,
  onCreate,
  children,
}: {
  label: string;
  placeholder: string;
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
        aria-label={placeholder}
        placeholder={placeholder}
        value={name}
        maxLength={100}
        onChange={(event) => setName(event.target.value)}
      />
      <button
        type="submit"
        aria-label={t("create")}
        title={t("create")}
        disabled={!name.trim()}
      >
        <CheckIcon aria-hidden />
      </button>
      <button
        type="button"
        aria-label={t("cancel")}
        title={t("cancel")}
        onClick={close}
      >
        <Cross2Icon aria-hidden />
      </button>
    </form>
  );
}
