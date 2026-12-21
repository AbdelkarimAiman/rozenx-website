import type { i18n as I18nInstance } from "i18next";
import { adminEn } from "./admin-en";
import { adminAr } from "./admin-ar";

const registered = new WeakSet<I18nInstance>();

export function registerAdminI18n(instance: I18nInstance): void {
  if (registered.has(instance)) return;
  instance.addResourceBundle("en", "translation", adminEn, true, false);
  instance.addResourceBundle("ar", "translation", adminAr, true, false);
  registered.add(instance);
}
