// QA-W3-05 i18n + theme + a11y presence cells (jsdom render evidence only).
// RTL pixel layout, 360px overflow, focus-trap and contrast are browser
// cells and stay NOT CLAIMED here (see qa.md manual-evidence rules).
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTranslation } from "react-i18next";

import { RozenxProvider, usePreferences } from "@/components/rozenx/provider";
import { en } from "@/lib/i18n/resources-en";
import { ar } from "@/lib/i18n/resources-ar";
import { registerAdminI18n } from "@/lib/i18n/admin";
import { BilingualEditor } from "@/components/admin/bilingual-editor";
import { StatCard } from "@/components/admin/stat-card";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { FormField } from "@/components/admin/form-field";
import { AdminScreenPending } from "@/components/admin/screen-states";
import LoginCardProbe from "@/test/admin-login-probe";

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

const h = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: (...a: unknown[]) => h.getSession(...a),
      signInWithPassword: (...a: unknown[]) => h.signInWithPassword(...a),
      signOut: vi.fn(async () => ({ error: null })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    rpc: vi.fn(async () => ({ data: null, error: null })),
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    })),
  },
}));

function ChromeProbe() {
  const { t, i18n } = useTranslation();
  registerAdminI18n(i18n);
  const { locale, theme, setLocale, setTheme } = usePreferences();
  return (
    <div>
      <p data-testid="locale">{locale}</p>
      <p data-testid="theme">{theme}</p>
      <h1>{t("adminAccessDeniedTitle")}</h1>
      <button type="button" onClick={() => setLocale("ar")}>
        To Arabic
      </button>
      <button type="button" onClick={() => setLocale("en")}>
        To English
      </button>
      <button type="button" onClick={() => setTheme("dark")}>
        To Dark
      </button>
      <button type="button" onClick={() => setTheme("light")}>
        To Light
      </button>
    </div>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  document.cookie = "rozenx-locale=; Max-Age=0; Path=/";
  document.documentElement.className = "";
  document.documentElement.removeAttribute("dir");
  document.documentElement.removeAttribute("lang");
  h.getSession.mockResolvedValue({ data: { session: null }, error: null });
  h.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { message: "Invalid login credentials" },
  });
});

afterEach(() => {
  localStorage.clear();
  document.cookie = "rozenx-locale=; Max-Age=0; Path=/";
  document.documentElement.className = "";
  document.documentElement.removeAttribute("dir");
  document.documentElement.removeAttribute("lang");
});

describe("EN/AR resource parity", () => {
  it("ar has exactly the same keys as en (Record<keyof en> enforced at compile time too)", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });

  it("no ar value is empty and no en value is a raw key", () => {
    for (const [k, v] of Object.entries(ar)) {
      expect(v, k).toBeTruthy();
    }
    for (const [k, v] of Object.entries(en)) {
      expect(v, k).not.toBe(k);
    }
  });
});

describe("locale + dir flip", () => {
  it("stored rozenx-locale=ar mounts RTL with lang=ar", async () => {
    localStorage.setItem("rozenx-locale", "ar");
    render(
      <RozenxProvider>
        <ChromeProbe />
      </RozenxProvider>,
    );
    await waitFor(() => expect(document.documentElement.getAttribute("dir")).toBe("rtl"));
    expect(document.documentElement.getAttribute("lang")).toBe("ar");
    expect(screen.getByTestId("locale")).toHaveTextContent("ar");
  });

  it("default mounts LTR/en", async () => {
    render(
      <RozenxProvider>
        <ChromeProbe />
      </RozenxProvider>,
    );
    await waitFor(() => expect(document.documentElement.getAttribute("dir")).toBe("ltr"));
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByRole("heading", { name: "Access denied" })).toBeInTheDocument();
  });

  it("setLocale(ar) flips dir, persists, and renders Arabic chrome", async () => {
    render(
      <RozenxProvider>
        <ChromeProbe />
      </RozenxProvider>,
    );
    await waitFor(() => expect(screen.getByText("Access denied")).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "To Arabic" }));
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: ar.adminAccessDeniedTitle })).toBeInTheDocument(),
    );
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    expect(localStorage.getItem("rozenx-locale")).toBe("ar");
  });

  it("bilingual fields keep per-field dirs under an Arabic UI (EN=ltr, AR=rtl)", async () => {
    localStorage.setItem("rozenx-locale", "ar");
    render(
      <RozenxProvider>
        <BilingualEditor
          label="Hero title"
          value={{ en: "Home", ar: "" }}
          onChange={vi.fn()}
          rows={2}
        />
      </RozenxProvider>,
    );
    await waitFor(() => expect(document.documentElement.getAttribute("dir")).toBe("rtl"));
    const enArea = screen.getByDisplayValue("Home");
    expect(enArea).toHaveAttribute("dir", "ltr");
    await act(async () => {
      const tab = screen.getByRole("tab", { name: "AR" });
      fireEvent.mouseDown(tab);
      fireEvent.click(tab);
    });
    const arArea = screen.getAllByRole("textbox").find((a) => a.getAttribute("lang") === "ar");
    expect(arArea).toHaveAttribute("dir", "rtl");
  });

  it("StatCard numeric value stays dir=ltr under Arabic UI", async () => {
    localStorage.setItem("rozenx-locale", "ar");
    render(
      <RozenxProvider>
        <StatCard label="Inquiries" value={42} />
      </RozenxProvider>,
    );
    await waitFor(() => expect(document.documentElement.getAttribute("dir")).toBe("rtl"));
    expect(screen.getByText("42")).toHaveAttribute("dir", "ltr");
  });
});

describe("theme persistence", () => {
  it("setTheme(dark) applies .dark and persists rozenx-theme=dark", async () => {
    render(
      <RozenxProvider>
        <ChromeProbe />
      </RozenxProvider>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "To Dark" }));
    });
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    expect(localStorage.getItem("rozenx-theme")).toBe("dark");
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
  });

  it("stored rozenx-theme=dark is honoured on mount", async () => {
    localStorage.setItem("rozenx-theme", "dark");
    render(
      <RozenxProvider>
        <ChromeProbe />
      </RozenxProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("theme")).toHaveTextContent("dark"));
  });

  it("setTheme(light) removes .dark and persists", async () => {
    localStorage.setItem("rozenx-theme", "dark");
    render(
      <RozenxProvider>
        <ChromeProbe />
      </RozenxProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("theme")).toHaveTextContent("dark"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "To Light" }));
    });
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(false));
    expect(localStorage.getItem("rozenx-theme")).toBe("light");
  });
});

describe("a11y presence (labels, alert, busy, dialog roles)", () => {
  it("AdminScreenPending exposes an aria-busy loading region", () => {
    const { container } = render(<AdminScreenPending />);
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
  });

  it("ConfirmDialog renders role=alertdialog labelled by its title", async () => {
    render(
      <RozenxProvider>
        <ConfirmDialog
          open
          title="Delete this lead?"
          description="This cannot be undone."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={vi.fn()}
        />
      </RozenxProvider>,
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Delete this lead?");
    const labelledBy = dialog.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy as string)?.textContent).toContain(
      "Delete this lead?",
    );
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("FormField associates its label with the control (notes textarea)", () => {
    render(
      <RozenxProvider>
        <FormField id="f-notes" label="Internal notes">
          <textarea id="f-notes" />
        </FormField>
      </RozenxProvider>,
    );
    expect(screen.getByLabelText("Internal notes")).toBeInTheDocument();
  });

  it("login fields are label-associated and failed submit marks aria-invalid with role=alert", async () => {
    render(<LoginCardProbe />);
    const email = await screen.findByLabelText(/Email/i);
    const password = screen.getByLabelText(/^Password$/i);
    expect(email).toHaveAttribute("id", "admin-login-email");
    expect(password).toHaveAttribute("id", "admin-login-password");
    expect(email).not.toHaveAttribute("aria-invalid", "true");
    fireEvent.change(email, { target: { value: "ada@example.com" } });
    fireEvent.change(password, { target: { value: "wrong-password" } });
    const submit = screen.getByRole("button", { name: /^Sign in$/i });
    await act(async () => {
      fireEvent.click(submit);
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Email or password is incorrect/i);
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAttribute("aria-invalid", "true");
  });
});

describe("tokens-only (static)", () => {
  it("no hardcoded hex colours in admin components, lib, queries, or admin routes", () => {
    const root = process.cwd();
    const dirs = [
      "src/components/admin",
      "src/lib/admin",
      "src/queries/admin",
      "src/queries/use-admin-leads.ts",
    ];
    const files: string[] = [];
    const walk = (p: string) => {
      const full = resolve(root, p);
      if (!existsSync(full)) return;
      if (statSync(full).isDirectory()) {
        for (const e of readdirSync(full)) walk(join(p, e));
      } else if (/\.(ts|tsx)$/.test(p)) files.push(full);
    };
    dirs.forEach(walk);
    readdirSync(resolve(root, "src/routes"))
      .filter((r) => r.startsWith("admin"))
      .forEach((r) => walk(join("src/routes", r)));
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      // Hex colour literal: #rgb/#rrggbb/#rrggbbaa not followed by a hex char.
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}(?![0-9a-fA-F])/);
    }
  });
});
