export const locales = ["vi", "en"] as const;
export type Locale = (typeof locales)[number];
export function resolveLocale(value?: string): Locale {
  return value === "en" ? "en" : "vi";
}
export const themes = ["light", "dark", "system"] as const;
export type Theme = (typeof themes)[number];
export function resolveTheme(value?: string): Theme {
  return value === "dark" || value === "system" ? value : "light";
}
