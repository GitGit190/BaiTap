"use client";
import { Spinner } from "@radix-ui/themes/components/spinner";
import { useTranslations } from "next-intl";
import styles from "./configuration.module.css";

export function ConfigurationSavingIndicator() {
  const t = useTranslations("configuration");
  return <Spinner size="1" className={styles.savingIndicator} role="status" aria-label={t("saving")} />;
}
