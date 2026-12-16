"use client";
import { setupListeners } from "@reduxjs/toolkit/query";
import { createContext, useContext, useState, useEffect } from "react";
import { Provider } from "react-redux";
import { NextIntlClientProvider } from "next-intl";
import { Toaster } from "sonner";
import { makeStore } from "@/store/store";
import { messages } from "@/i18n";
import type { Locale, Theme } from "@/i18n/locales";
type Preferences = { locale: Locale; theme: Theme };
const PreferencesContext = createContext<{
  prefs: Preferences;
  update: (changes: Partial<Preferences>) => void;
} | null>(null);
export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("Missing AppProvider");
  return context;
}
export function AppProvider({
  initial,
  children,
}: {
  initial: Preferences;
  children: React.ReactNode;
}) {
  const [store] = useState(makeStore);
  useEffect(() => setupListeners(store.dispatch), [store]);
  const [prefs, setPrefs] = useState(initial);
  function update(changes: Partial<Preferences>) {
    const next = { ...prefs, ...changes };
    for (const [k, v] of Object.entries(changes))
      document.cookie =
        "colen_" + k + "=" + v + "; Path=/; Max-Age=31536000; SameSite=Lax";
    document.documentElement.lang = next.locale;
    document.documentElement.dataset.theme = next.theme;
    setPrefs(next);
  }
  return (
    <Provider store={store}>
      <PreferencesContext.Provider value={{ prefs, update }}>
        <NextIntlClientProvider
          locale={prefs.locale}
          messages={messages[prefs.locale]}
          timeZone="Asia/Ho_Chi_Minh"
        >
          {children}
          <Toaster theme={prefs.theme} />
        </NextIntlClientProvider>
      </PreferencesContext.Provider>
    </Provider>
  );
}
