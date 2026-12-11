import { describe, it, expect } from "vitest";
import { buildSummary, type BuilderToggles } from "@/components/rozenx/solution-builder";

const base: BuilderToggles = {
  bilingual: true,
  ai: false,
  cms: true,
  automation: false,
  analytics: true,
  theme: true,
};

describe("solution builder summary", () => {
  it("builds EN summary with active modules", () => {
    const s = buildSummary("en", "website", base);
    expect(s).toContain("Concept: Bilingual Marketing CMS");
    expect(s).toContain("Bilingual EN/AR & RTL");
    expect(s).toContain("Admin CMS");
    expect(s).toContain("Illustrative scope");
  });

  it("builds AR summary localized", () => {
    const s = buildSummary("ar", "dashboard", base);
    expect(s).toContain("لوحة عمليات الأعمال");
    expect(s).toContain("ثنائي اللغة");
  });

  it("reports none when no modules active", () => {
    const none = buildSummary("en", "crm", {
      bilingual: false,
      ai: false,
      cms: false,
      automation: false,
      analytics: false,
      theme: false,
    });
    expect(none).toContain("Enabled modules: none");
  });

  it("AI framing is client-product scoped, no internal RoZenX AI hint", () => {
    const withAi = buildSummary("en", "mvp", { ...base, ai: true });
    expect(withAi).toContain("AI Assistant");
    // Brand lock: must not claim RoZenX internal ops use AI/virtual staff
    expect(withAi.toLowerCase()).not.toContain("rozenx's virtual");
    expect(withAi.toLowerCase()).not.toContain("our ai staff");
    expect(withAi.toLowerCase()).not.toContain("virtual employee");
  });

  it("AR AI toggle label present", () => {
    const s = buildSummary("ar", "brand", { ...base, ai: true });
    expect(s).toContain("مساعد ذكي للمنتج");
  });

  it("all 6 modules active EN summary lists every module", () => {
    const all: BuilderToggles = {
      bilingual: true,
      ai: true,
      cms: true,
      automation: true,
      analytics: true,
      theme: true,
    };
    const s = buildSummary("en", "website", all);
    expect(s).toContain("Bilingual EN/AR & RTL");
    expect(s).toContain("AI Assistant");
    expect(s).toContain("Admin CMS");
    expect(s).toContain("Automation & WhatsApp");
    expect(s).toContain("Analytics");
    expect(s).toContain("Dark / Light Theme");
  });

  it("all 6 modules active AR summary lists every module", () => {
    const all: BuilderToggles = {
      bilingual: true,
      ai: true,
      cms: true,
      automation: true,
      analytics: true,
      theme: true,
    };
    const s = buildSummary("ar", "dashboard", all);
    expect(s).toContain("ثنائي اللغة");
    expect(s).toContain("مساعد ذكي للمنتج");
    expect(s).toContain("لوحة تحكم");
    expect(s).toContain("الأتمتة");
    expect(s).toContain("التحليلات");
    expect(s).toContain("الوضع الداكن");
  });

  it("automation archetype summary", () => {
    const s = buildSummary("en", "automation", base);
    expect(s).toContain("Concept: Automation Workflow Pack");
  });

  it("AI present case includes AI Assistant", () => {
    const s = buildSummary("en", "mvp", { ...base, ai: true });
    expect(s).toContain("AI Assistant");
  });
});
