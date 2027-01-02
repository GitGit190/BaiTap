"use client";
import { useTranslations } from "next-intl";
import { CalendarIcon, ChevronDownIcon, UploadIcon } from "@radix-ui/react-icons";
import type { CustomField } from "@colen/shared";
import styles from "./form-editor.module.css";

/** A static picture of the input, so the designer shows what people will fill in. */
export function FieldPreview({ type, options }: {
  type: CustomField["type"];
  options: string[];
}) {
  const t = useTranslations("configuration");
  if ((type === "radio" || type === "multiSelect") && options.length)
    return <ul className={styles.optionPreview} aria-hidden>
      {options.map((option) => <li key={option}>
        <i data-round={type === "radio"} /> {option}
      </li>)}
    </ul>;
  if (type === "checkbox")
    return <div className={styles.optionPreview} aria-hidden><i /></div>;
  return <div className={styles.fieldPlaceholder} data-tall={type === "textarea"} aria-hidden>
    {type === "attachment" && <UploadIcon />}
    <span>{t(type === "attachment" ? "chooseFiles" : type)}</span>
    {type === "date" && <CalendarIcon />}
    {(type === "select" || type === "userPicker") && <ChevronDownIcon />}
  </div>;
}
