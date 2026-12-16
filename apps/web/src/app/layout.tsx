import { cookies } from "next/headers";
import { resolveLocale, resolveTheme } from "@/i18n/locales";
import { AppProvider } from "@/providers/AppProvider";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/vietnamese-400.css";
import "@fontsource/inter/vietnamese-500.css";
import "@fontsource/inter/vietnamese-600.css";
import "@fontsource/geist-mono/latin-400.css";
import "@fontsource/geist-mono/latin-500.css";
import "@fontsource/geist-mono/vietnamese-400.css";
import "@fontsource/geist-mono/vietnamese-500.css";
import "./globals.css";
export const metadata = {
  title: "Colen",
  description: "Team projects and sprint planning",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  const locale = resolveLocale(jar.get("colen_locale")?.value),
    theme = resolveTheme(jar.get("colen_theme")?.value);
  return (
    <html lang={locale} data-theme={theme}>
      <body>
        <AppProvider initial={{ locale, theme }}>{children}</AppProvider>
      </body>
    </html>
  );
}
import "@/features/auth/auth.css";
