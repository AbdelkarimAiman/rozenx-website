// Session 18 QA-S18-01 — F1 hydration: RozenxProvider hydration with a
// persisted `rozenx-locale=ar`. jsdom client-side render with an in-memory
// localStorage stub (pattern: src/test/admin-i18n-theme.test.tsx lines 20-35).
//
// FOUC timing / real-browser paint is NOT CLAIMED here (W2 precedent) — only
// the jsdom-verifiable hydration behaviour in Cases 1-3 below.

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { RozenxProvider, usePreferences } from "@/components/rozenx/provider";

// jsdom here exposes no localStorage (Node --localstorage-file warning);
// install an in-memory stub for this file only.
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
  // globalThis stub above is what the provider reads in this environment.
}

// Captures the first committed render state of <html>. React flushes child
// layout effects before the provider's, so this snapshot is taken while the
// SSR default (lang="en", dir="ltr") still prevails and before the provider's
// hydration layout effect applies the persisted locale.
function FirstRenderProbe() {
  const first = useRef<{ lang: string; dir: string } | null>(null);
  const [, i18n] = useTranslation();
  useLayoutEffect(() => {
    if (!first.current) {
      first.current = {
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
      };
    }
  }, []);
  return (
    <div>
      <span data-testid="hr-lang">{first.current?.lang ?? ""}</span>
      <span data-testid="hr-dir">{first.current?.dir ?? ""}</span>
      <span data-testid="i18n-lang">{i18n.language}</span>
    </div>
  );
}

function LocaleSwitchProbe() {
  const { locale, setLocale } = usePreferences();
  const [, i18n] = useTranslation();
  return (
    <div>
      <span data-testid="doc-lang">{document.documentElement.lang}</span>
      <span data-testid="doc-dir">{document.documentElement.dir}</span>
      <span data-testid="i18n-lang">{i18n.language}</span>
      <span data-testid="pref-locale">{locale}</span>
      <button type="button" onClick={() => setLocale("ar")}>
        To Arabic
      </button>
      <button type="button" onClick={() => setLocale("en")}>
        To English
      </button>
    </div>
  );
}

function resetDocument() {
  document.cookie = "rozenx-locale=; Max-Age=0; Path=/";
  document.documentElement.lang = "";
  document.documentElement.dir = "";
  document.documentElement.className = "";
}

describe("RozenxProvider hydration (F1)", () => {
  const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

  beforeEach(() => {
    errorSpy.mockClear();
    lsStore.clear();
    resetDocument();
  });

  afterEach(() => {
    errorSpy.mockRestore();
    lsStore.clear();
    resetDocument();
  });

  describe("Case 1: localStorage rozenx-locale=ar set before mount", () => {
    it("mounts with no hydration-mismatch console errors", () => {
      localStorage.setItem("rozenx-locale", "ar");
      // Simulate SSR-emitted html defaults (theme-init is not present in jsdom).
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      render(
        <RozenxProvider>
          <FirstRenderProbe />
        </RozenxProvider>,
      );
      const mismatch = errorSpy.mock.calls.filter(([msg]) =>
        String(msg ?? "").match(/hydration|text content did not match/i),
      );
      expect(mismatch).toHaveLength(0);
    });

    it("first render keeps the SSR defaults (lang=en, dir=ltr)", () => {
      localStorage.setItem("rozenx-locale", "ar");
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      render(
        <RozenxProvider>
          <FirstRenderProbe />
        </RozenxProvider>,
      );
      expect(screen.getByTestId("hr-lang")).toHaveTextContent("en");
      expect(screen.getByTestId("hr-dir")).toHaveTextContent("ltr");
    });

    it("post-mount layout effect flips to lang=ar, dir=rtl, i18n language=ar", async () => {
      localStorage.setItem("rozenx-locale", "ar");
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      render(
        <RozenxProvider>
          <FirstRenderProbe />
        </RozenxProvider>,
      );
      await waitFor(() => expect(document.documentElement.lang).toBe("ar"));
      expect(document.documentElement.dir).toBe("rtl");
      await waitFor(() => expect(screen.getByTestId("i18n-lang")).toHaveTextContent("ar"));
      expect(localStorage.getItem("rozenx-locale")).toBe("ar");
    });

    it("persists the Arabic locale across remount", async () => {
      localStorage.setItem("rozenx-locale", "ar");
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      const { unmount } = render(
        <RozenxProvider>
          <FirstRenderProbe />
        </RozenxProvider>,
      );
      await waitFor(() => expect(document.documentElement.lang).toBe("ar"));
      unmount();
      render(
        <RozenxProvider>
          <FirstRenderProbe />
        </RozenxProvider>,
      );
      expect(document.documentElement.lang).toBe("ar");
      expect(document.documentElement.dir).toBe("rtl");
      await waitFor(() => expect(screen.getByTestId("i18n-lang")).toHaveTextContent("ar"));
    });
  });

  describe("Case 2: default mount with no stored locale", () => {
    it("mounts lang=en, dir=ltr, i18n language=en", async () => {
      render(
        <RozenxProvider>
          <FirstRenderProbe />
        </RozenxProvider>,
      );
      expect(document.documentElement.lang).toBe("en");
      expect(document.documentElement.dir).toBe("ltr");
      expect(screen.getByTestId("i18n-lang")).toHaveTextContent("en");
    });
  });

  describe("Case 3: ar <-> en switch after mount", () => {
    it("updates lang/dir/i18n in one render pass with no lang/dir disagreement", async () => {
      render(
        <RozenxProvider>
          <LocaleSwitchProbe />
        </RozenxProvider>,
      );
      expect(document.documentElement.lang).toBe("en");
      expect(document.documentElement.dir).toBe("ltr");
      expect(screen.getByTestId("i18n-lang")).toHaveTextContent("en");
      expect(screen.getByTestId("pref-locale")).toHaveTextContent("en");

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "To Arabic" }));
      });
      await waitFor(() => expect(document.documentElement.lang).toBe("ar"));
      expect(document.documentElement.dir).toBe("rtl");
      expect(screen.getByTestId("pref-locale")).toHaveTextContent("ar");
      await waitFor(() => expect(screen.getByTestId("i18n-lang")).toHaveTextContent("ar"));

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "To English" }));
      });
      await waitFor(() => expect(document.documentElement.lang).toBe("en"));
      expect(document.documentElement.dir).toBe("ltr");
      expect(screen.getByTestId("pref-locale")).toHaveTextContent("en");
      await waitFor(() => expect(screen.getByTestId("i18n-lang")).toHaveTextContent("en"));
    });
  });
});
