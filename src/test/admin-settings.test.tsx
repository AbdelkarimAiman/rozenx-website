import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { createI18n } from "@/lib/i18n";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  role: "super_admin" as string,
}));

vi.mock("@/lib/admin/auth", () => ({
  useAdminAuth: () => ({
    session: null,
    profile: null,
    role: h.role,
    status: "authed",
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: h.rpc,
    storage: {
      from: () => ({
        upload: vi.fn(),
        getPublicUrl: () => ({ data: { publicUrl: "https://example.com/x.png" } }),
      }),
    },
  },
}));

import SettingsScreen from "@/components/admin/screens/settings-screen";

function renderSettings() {
  return render(
    <I18nextProvider i18n={createI18n("en")}>
      <SettingsScreen />
    </I18nextProvider>,
  );
}

/** Radix Switch/Tab triggers in jsdom need press events before click to toggle. */
function activate(el: HTMLElement) {
  fireEvent.mouseDown(el);
  fireEvent.pointerDown(el);
  fireEvent.click(el);
}

const fixture = {
  contact_channels: {
    official_email: "",
    whatsapp_number: "",
    whatsapp_url: "",
    linkedin_url: "",
    x_url: "",
    calendly_url: "",
    show_official_email: false,
    show_whatsapp: false,
    show_linkedin: false,
    show_x: false,
    show_calendly: false,
  },
  brand_assets: {
    logo_light_url: "",
    logo_dark_url: "",
    favicon_url: "",
    og_default_image_url: "",
    logo_alt_en: "RoZenX",
    logo_alt_ar: "روزنكس",
  },
  site_defaults: {
    site_name_en: "RoZenX",
    site_name_ar: "روزنكس",
    tagline_en: "",
    tagline_ar: "",
    default_locale: "en",
    default_theme: "system",
    twitter_handle: "",
  },
  maintenance: { is_enabled: false, message_en: "Back soon", message_ar: "سنعود" },
};

beforeEach(() => {
  h.rpc.mockReset();
  h.role = "super_admin";
  h.rpc.mockImplementation(async (fn: string, args?: Record<string, unknown>) => {
    if (fn === "get_site_settings") return { data: fixture, error: null };
    if (fn === "update_site_settings") return { data: {}, error: null };
    void args;
    return { data: null, error: null };
  });
});

describe("admin settings screen", () => {
  it("renders 4 human-named tabs", async () => {
    renderSettings();
    expect(await screen.findByRole("tab", { name: "Contact channels" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Brand assets" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Site defaults" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Maintenance" })).toBeInTheDocument();
    // Human names, never raw keys.
    expect(screen.queryByRole("tab", { name: /contact_channels/ })).not.toBeInTheDocument();
  });

  it("derives whatsapp_url live from whatsapp_number and saves exact 11-key payload", async () => {
    renderSettings();
    const input = await screen.findByLabelText(/WhatsApp number/i);
    fireEvent.change(input, { target: { value: "+20 100 123 4567" } });
    const urlInput = screen.getByLabelText(/WhatsApp URL/i) as HTMLInputElement;
    expect(urlInput.value).toBe("https://wa.me/201001234567");
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() =>
      expect(
        h.rpc.mock.calls.some(
          ([fn, args]) =>
            fn === "update_site_settings" &&
            (args as { p_key?: string }).p_key === "contact_channels",
        ),
      ).toBe(true),
    );
    const call = h.rpc.mock.calls.find(
      ([fn, args]) =>
        fn === "update_site_settings" && (args as { p_key?: string }).p_key === "contact_channels",
    )!;
    const value = (call[1] as { p_value: Record<string, unknown> }).p_value;
    expect(Object.keys(value).sort()).toEqual(
      [
        "calendly_url",
        "linkedin_url",
        "official_email",
        "show_calendly",
        "show_linkedin",
        "show_official_email",
        "show_whatsapp",
        "show_x",
        "whatsapp_number",
        "whatsapp_url",
        "x_url",
      ].sort(),
    );
    expect(value["whatsapp_url"]).toBe("https://wa.me/201001234567");
  });

  it("warns when a shown channel is empty", async () => {
    renderSettings();
    const sw = await screen.findByRole("switch", { name: /Show LinkedIn/i });
    activate(sw);
    expect(await screen.findByText(/LinkedIn is shown but URL is empty/i)).toBeInTheDocument();
    activate(sw);
    await waitFor(() =>
      expect(screen.queryByText(/LinkedIn is shown but URL is empty/i)).not.toBeInTheDocument(),
    );
  });

  it("maintenance enable requires strong confirm before RPC", async () => {
    renderSettings();
    await screen.findByRole("tab", { name: "Maintenance" });
    activate(screen.getByRole("tab", { name: "Maintenance" }));
    const sw = await screen.findByRole("switch", { name: /Enable maintenance mode/i });
    activate(sw);
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    // Confirm dialog appears; RPC not yet called for maintenance.
    expect(await screen.findByText(/Enable maintenance mode\?/i)).toBeInTheDocument();
    expect(
      h.rpc.mock.calls.some(
        ([fn, args]) =>
          fn === "update_site_settings" && (args as { p_key?: string }).p_key === "maintenance",
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /Enable maintenance/i }));
    await waitFor(() =>
      expect(
        h.rpc.mock.calls.some(
          ([fn, args]) =>
            fn === "update_site_settings" && (args as { p_key?: string }).p_key === "maintenance",
        ),
      ).toBe(true),
    );
  });

  it("viewer is read-only with reason", async () => {
    h.role = "viewer";
    renderSettings();
    expect(
      (await screen.findAllByText(/Read-only for lead_manager and viewer roles/i)).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Save$/i })).not.toBeInTheDocument();
  });

  it("brand tab shows theme chips and 1200x630 guidance", async () => {
    renderSettings();
    activate(await screen.findByRole("tab", { name: "Brand assets" }));
    expect(await screen.findByText(/On light background/i)).toBeInTheDocument();
    expect(await screen.findByText(/On dark background/i)).toBeInTheDocument();
    expect(await screen.findByText(/1200×630/i)).toBeInTheDocument();
  });
});
