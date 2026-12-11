import { describe, expect, it } from "vitest";
import {
  mergeBuilderSummary,
  resolveSolutionProjectType,
  VALID_PROJECT_TYPES,
} from "./builder-handoff";
import { solutions } from "./site-content";
import {
  buildSummary,
  formatModuleCount,
  getArchitectureStack,
} from "@/components/rozenx/solution-builder";

describe("builder handoff & solution mapping", () => {
  it("replaces previous Solution Builder summary on consecutive Build This clicks without duplication", () => {
    const first = buildSummary("en", "automation", {
      bilingual: true,
      ai: true,
      cms: false,
      automation: true,
      analytics: true,
      theme: true,
    });
    const second = buildSummary("en", "mvp", {
      bilingual: true,
      ai: false,
      cms: true,
      automation: false,
      analytics: true,
      theme: true,
    });

    const afterFirst = mergeBuilderSummary("Need launch in Q2.", first);
    const afterSecond = mergeBuilderSummary(afterFirst, second);

    expect(afterSecond).toContain("Need launch in Q2.");
    expect(afterSecond).toContain("Concept: Startup MVP Blueprint");
    expect(afterSecond).not.toContain("Concept: Automation Workflow Pack");
    expect(afterSecond.match(/^Concept:/gm)?.length).toBe(1);
  });

  it("maps every solution slug to a valid #contact project_type option", () => {
    for (const sol of solutions) {
      const resolved = resolveSolutionProjectType(sol.slug);
      expect(VALID_PROJECT_TYPES).toContain(resolved);
    }
    expect(resolveSolutionProjectType("lead-crm-hub")).toBe("crm");
    expect(resolveSolutionProjectType("bilingual-marketing-cms")).toBe("website");
  });

  it("updates architecture stack dynamically and formats Arabic pluralization accurately", () => {
    const baseStack = getArchitectureStack(
      "crm",
      {
        bilingual: false,
        ai: false,
        cms: false,
        automation: false,
        analytics: false,
        theme: false,
      },
      "en",
    );
    const fullStack = getArchitectureStack(
      "crm",
      { bilingual: true, ai: true, cms: true, automation: true, analytics: true, theme: true },
      "en",
    );
    expect(fullStack.length).toBeGreaterThan(baseStack.length);
    expect(fullStack).toContain("Client LLM API");
    expect(fullStack).toContain("WhatsApp / Webhook Jobs");

    expect(formatModuleCount(0, "ar")).toBe("0 وحدات");
    expect(formatModuleCount(1, "ar")).toBe("وحدة واحدة");
    expect(formatModuleCount(2, "ar")).toBe("وحدتان");
    expect(formatModuleCount(5, "ar")).toBe("5 وحدات");
    expect(formatModuleCount(11, "ar")).toBe("11 وحدة");
  });
});
