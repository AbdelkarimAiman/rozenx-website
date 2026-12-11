import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./resources-en";
import { ar } from "./resources-ar";
import type { Locale } from "@/lib/preferences";
export function createI18n(initialLocale?: Locale) {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    resources: { en: { translation: en }, ar: { translation: ar } },
    lng: initialLocale ?? "en",
    fallbackLng: "en",
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}
