import type { Locale } from "./locales";
import viCommon from "../../public/locales/vi/common.json";
import enCommon from "../../public/locales/en/common.json";
export const messages = {
  vi: { common: viCommon },
  en: { common: enCommon },
} satisfies Record<Locale, object>;
