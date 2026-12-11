import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { I18nextProvider } from "react-i18next";
import { LazyMotion, domAnimation, MotionConfig } from "framer-motion";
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
function safeGet(key: string): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function RozenxProvider({ children }: { children: ReactNode }) {
  const [theme, updateTheme] = useState<Theme>("system");
  const [locale, updateLocale] = useState<Locale>("en");
  const [reduced, updateReduced] = useState<boolean>(false);
  const [ready, setReady] = useState(false);
  const i18n = useMemo(() => createI18n("en"), []);

  useIsomorphicLayoutEffect(() => {
    const storedTheme = resolveTheme(safeGet("rozenx-theme"));
    const storedLocale = resolveLocale(
      safeGet("rozenx-locale"),
      typeof navigator !== "undefined" ? navigator.language : "en",
    );
    const storedReduced = safeGet("rozenx-reduced-motion") === "true";
    updateTheme(storedTheme);
    updateLocale(storedLocale);
    updateReduced(storedReduced);
    if (storedLocale !== i18n.language) {
      void i18n.changeLanguage(storedLocale);
    }
    document.documentElement.lang = storedLocale;
    document.documentElement.dir = storedLocale === "ar" ? "rtl" : "ltr";
    setReady(true);
  }, [i18n]);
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
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion={reduced ? "always" : "user"}>{children}</MotionConfig>
        </LazyMotion>
      </I18nextProvider>
    </Preferences.Provider>
  );
}
