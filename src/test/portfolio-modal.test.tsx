import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RozenxProvider } from "@/components/rozenx/provider";
import {
  PortfolioDetailModal,
  type PortfolioHandoffPayload,
} from "@/components/rozenx/portfolio-modal";
import { localizePortfolioTag, resolvePortfolioDetails } from "@/lib/portfolio-showcase";

const lsStore = new Map<string, string>();
const lsStub = {
  getItem: (k: string) => lsStore.get(k) ?? null,
  setItem: (k: string, v: string) => void lsStore.set(k, String(v)),
  removeItem: (k: string) => void lsStore.delete(k),
  clear: () => lsStore.clear(),
  key: (i: number) => [...lsStore.keys()][i] ?? null,
};
Object.defineProperty(globalThis, "localStorage", { value: lsStub, configurable: true });
try {
  Object.defineProperty(window, "localStorage", { value: lsStub, configurable: true });
} catch {
  // jsdom fallback
}

const showcaseItem: Record<string, unknown> = {
  slug: "showcase-bilingual-lead-crm",
  title_en: "Smart Lead Intake & CRM Pipeline",
  title_ar: "نظام استقبال الطلبات وإدارة العملاء (CRM)",
  client_en: "Studio Showcase — Concept",
  client_ar: "نموذج عرض — استوديو RoZenX",
  summary_en: "Demonstrates protected intake with Turnstile and CRM pipeline.",
  summary_ar: "يوضّح نموذج استقبال محمي بـ Turnstile ومراحل متابعة CRM.",
  cover_image_url: "/images/portfolio/bilingual-lead-crm.svg",
  tags: ["CRM", "Automation", "Security", "Analytics"],
};

beforeEach(() => {
  lsStore.clear();
  document.cookie = "rozenx-locale=; Max-Age=0; Path=/";
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("portfolio-showcase helpers", () => {
  it("localizes known tags to Arabic and preserves English or unknown tags", () => {
    expect(localizePortfolioTag("Dashboard", "ar")).toBe("لوحة تحكم");
    expect(localizePortfolioTag("Automation", "ar")).toBe("أتمتة");
    expect(localizePortfolioTag("Automation", "en")).toBe("Automation");
    expect(localizePortfolioTag("Fintech", "ar")).toBe("Fintech");
  });

  it("maps every seeded showcase slug to structured details and valid projectType", () => {
    const slugs = [
      "showcase-ops-command-center",
      "showcase-bilingual-lead-crm",
      "showcase-editorial-cms-platform",
      "showcase-workflow-automation-pack",
    ];
    for (const slug of slugs) {
      const details = resolvePortfolioDetails({ slug, title_en: slug, tags: [] }, "ar");
      expect(details.problem.length).toBeGreaterThan(10);
      expect(details.solution.length).toBeGreaterThan(10);
      expect(details.capabilities.length).toBeGreaterThanOrEqual(3);
      expect(details.projectType).toBeTruthy();
      expect(details.solutionInterest).toBeTruthy();
    }
  });
});

describe("PortfolioDetailModal", () => {
  it("renders bilingual details in Arabic and triggers #contact handoff cleanly", async () => {
    const onOpenChange = vi.fn();
    const onRequestSimilar = vi.fn<(p: PortfolioHandoffPayload) => void>();

    render(
      <RozenxProvider initialLocale="ar">
        <PortfolioDetailModal
          item={showcaseItem}
          open
          onOpenChange={onOpenChange}
          onRequestSimilar={onRequestSimilar}
        />
      </RozenxProvider>,
    );

    expect(await screen.findByText("نظام استقبال الطلبات وإدارة العملاء (CRM)")).toBeVisible();
    expect(screen.getByText("نموذج عرض — استوديو RoZenX")).toBeVisible();
    expect(screen.getByText("التحدي")).toBeVisible();
    expect(screen.getByText("الحل")).toBeVisible();
    expect(screen.getByText("أبرز المزايا")).toBeVisible();
    expect(screen.getByText("إدارة العملاء (CRM)")).toBeVisible();
    expect(screen.getByText("أتمتة")).toBeVisible();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /اطلب مشروعاً مشابهاً/ }));
    });

    expect(onRequestSimilar).toHaveBeenCalledTimes(1);
    const payload = onRequestSimilar.mock.calls[0]?.[0];
    expect(payload?.projectType).toBe("crm");
    expect(payload?.solutionInterest).toBe("lead-crm-hub");
    expect(payload?.message).toContain("التصور:");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
