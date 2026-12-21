import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { publicEn } from "./public-en";
import { publicAr } from "./public-ar";
import type { Locale } from "@/lib/preferences";

export function createPublicI18n(initialLocale?: Locale) {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    resources: { en: { translation: publicEn }, ar: { translation: publicAr } },
    lng: initialLocale ?? "en",
    fallbackLng: "en",
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}
