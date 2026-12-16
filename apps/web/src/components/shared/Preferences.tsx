"use client";
import { useTranslations } from "next-intl";
import { Choice } from "@/components/ui/Controls";
import { themes, resolveLocale, resolveTheme } from "@/i18n/locales";
import { usePreferences } from "@/providers/AppProvider";
export function Preferences() {
  const t = useTranslations("common"),
    { prefs, update } = usePreferences();
  return (
    <div className="flex gap-2">
      <Choice
        label={t("language")}
        value={prefs.locale}
        onChange={(v) => update({ locale: resolveLocale(v) })}
        options={[
          { value: "vi", label: "VI" },
          { value: "en", label: "EN" },
        ]}
      />
      <Choice
        label={t("theme")}
        value={prefs.theme}
        onChange={(v) => update({ theme: resolveTheme(v) })}
        options={themes.map((value) => ({ value, label: t(value) }))}
      />
    </div>
  );
}
