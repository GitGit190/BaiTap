"use client";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import styles from "./rich-text.module.css";

export type RichTextEditorProps = {
  label: string;
  describedBy?: string;
  /** Markdown. Read once when the editor opens. */
  value: string;
  onChange: (markdown: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
};

function Loading() {
  const t = useTranslations("configuration");
  return <div className={styles.loading} role="status">{t("editorLoading")}</div>;
}

/** The Atlassian editor needs the DOM and is large, so it loads only where it is used. */
export const RichTextEditor = dynamic<RichTextEditorProps>(
  () => import("./AtlassianEditor"),
  { ssr: false, loading: Loading },
);
