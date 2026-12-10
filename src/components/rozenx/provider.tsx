import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { MotionConfig } from "framer-motion";
import { createI18n } from "@/lib/i18n";
import { resolveTheme, resolveLocale, type Theme, type Locale } from "@/lib/preferences";
const Preferences = createContext({
  theme: "system" as Theme,
  locale: "en" as Locale,
  reduced: false,
  setTheme: (_: Theme) => {},
  setLocale: (_: Locale) => {},
  setReduced: (_: boolean) => {},
});
export const usePreferences = () => useContext(Preferences);
export function RozenxProvider({ children }: { children: ReactNode }) {
  const i18n = useMemo(createI18n, []);
  const [theme, updateTheme] = useState<Theme>("system");
  const [locale, updateLocale] = useState<Locale>("en");
  const [reduced, updateReduced] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let storedTheme: string | null = null;
    let storedLocale: string | null = null;
    let storedReduced = false;
    try {
      storedTheme = localStorage.getItem("rozenx-theme");
      storedLocale = localStorage.getItem("rozenx-locale");
      storedReduced = localStorage.getItem("rozenx-reduced-motion") === "true";
    } catch {
      // storage unavailable (privacy mode) — fall through to defaults
    }
    updateTheme(resolveTheme(storedTheme));
    updateLocale(resolveLocale(storedLocale, navigator.language));
    updateReduced(storedReduced);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme, ready]);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    void i18n.changeLanguage(locale);
  }, [locale, i18n, ready]);
  useEffect(() => {
    if (ready) document.documentElement.dataset["reducedMotion"] = String(reduced);
  }, [reduced, ready]);
  const persist = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // persistence is best-effort
    }
  };
  return (
    <Preferences.Provider
      value={{
        theme,
        locale,
        reduced,
        setTheme: (value) => {
          updateTheme(value);
          persist("rozenx-theme", value);
        },
        setLocale: (value) => {
          updateLocale(value);
          persist("rozenx-locale", value);
        },
        setReduced: (value) => {
          updateReduced(value);
          persist("rozenx-reduced-motion", String(value));
        },
      }}
    >
      <I18nextProvider i18n={i18n}>
        <MotionConfig reducedMotion={reduced ? "always" : "user"}>{children}</MotionConfig>
      </I18nextProvider>
    </Preferences.Provider>
  );
}
