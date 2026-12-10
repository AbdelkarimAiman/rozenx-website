export type Theme = "light" | "dark" | "system";
export type Locale = "en" | "ar";
export function resolveTheme(value: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}
export function resolveLocale(value: string | null, language: string): Locale {
  return value === "en" || value === "ar"
    ? value
    : language.toLowerCase().startsWith("ar")
      ? "ar"
      : "en";
}
export const sectionIds = [
  "hero",
  "services",
  "solutions",
  "process",
  "portfolio",
  "faq",
  "contact",
  "footer",
] as const;
