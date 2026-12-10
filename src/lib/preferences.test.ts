import { describe, expect, it } from "vitest";
import { resolveTheme, resolveLocale, sectionIds } from "./preferences";
import { en } from "./i18n/resources-en";
import { ar } from "./i18n/resources-ar";
describe("Stage 1 contracts", () => {
  it("defaults theme to system and preserves supported themes", () => {
    expect(resolveTheme(null)).toBe("system");
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("bad")).toBe("system");
  });
  it("prefers saved locale and otherwise detects Arabic", () => {
    expect(resolveLocale(null, "ar-EG")).toBe("ar");
    expect(resolveLocale(null, "en-US")).toBe("en");
    expect(resolveLocale("en", "ar-SA")).toBe("en");
  });
  it("has the eight locked sections in order", () => {
    expect(sectionIds).toEqual([
      "hero",
      "services",
      "solutions",
      "process",
      "portfolio",
      "faq",
      "contact",
      "footer",
    ]);
  });
  it("provides identical English and Arabic chrome keys", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });
});
