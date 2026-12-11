import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("@/components/rozenx/provider", () => ({
  usePreferences: () => ({
    locale: "en",
    reduced: false,
    theme: "system",
    setTheme: () => {},
    setLocale: () => {},
    setReduced: () => {},
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: "en" } }),
}));

import SolutionBuilder from "@/components/rozenx/solution-builder";

describe("SolutionBuilder UI", () => {
  it("renders and toggles a module + Build This fires onBuild", async () => {
    const onBuild = vi.fn();
    render(<SolutionBuilder onBuild={onBuild} />);
    // click automation toggle? Switch aria-label "Automation & WhatsApp"
    const sw = screen.getByLabelText("Automation & WhatsApp");
    fireEvent.click(sw);
    const btn = screen.getByRole("button", { name: "Build This" });
    fireEvent.click(btn);
    expect(onBuild).toHaveBeenCalled();
    const payload = onBuild.mock.calls[0]![0];
    expect(payload.projectType).toBe("website");
    expect(payload.solutionInterest).toBe("bilingual-marketing-cms");
    expect(payload.message).toContain("Automation & WhatsApp");
  });
});
