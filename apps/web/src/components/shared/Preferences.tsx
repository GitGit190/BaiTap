"use client";
import { useTranslations } from "next-intl";
import { MoonIcon, SunIcon } from "@radix-ui/react-icons";
import { useSyncExternalStore } from "react";
import { Choice, ToggleSwitch } from "@/components/ui/Controls";
import { resolveLocale } from "@/i18n/locales";
import { usePreferences } from "@/providers/AppProvider";

const darkColorScheme = "(prefers-color-scheme: dark)";

function subscribeToColorScheme(onChange: () => void) {
  const media = window.matchMedia(darkColorScheme);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function systemUsesDarkMode() {
  return window.matchMedia(darkColorScheme).matches;
}

function getServerColorScheme() {
  return false;
}

export function Preferences() {
  const t = useTranslations("common"),
    { prefs, update } = usePreferences();
  const systemDark = useSyncExternalStore(
    subscribeToColorScheme,
    systemUsesDarkMode,
    getServerColorScheme,
  );

  const darkMode =
    prefs.theme === "dark" || (prefs.theme === "system" && systemDark);

  return (
    <div className="flex gap-2 items-center">
      <ToggleSwitch
        label={t("darkMode")}
        hideLabel
        checked={darkMode}
        onChange={(checked) => update({ theme: checked ? "dark" : "light" })}
      >
        {darkMode ? <MoonIcon /> : <SunIcon />}
      </ToggleSwitch>
      
      <Choice
        label={t("language")}
        value={prefs.locale}
        className="rounded-md text-[12px] min-h-0 md:min-w-18"
        onChange={(v) => update({ locale: resolveLocale(v) })}
        options={[
          { value: "vi", label: "VI" },
          { value: "en", label: "EN" },
        ]}
      />
    </div>
  );
}
