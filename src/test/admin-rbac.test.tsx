// QA-W3-02 RBAC: per-role route denial reaches AccessDenied with ZERO data
// fetches (mock seam counters), plus control-level disabled-with-reason.
// Evidence kind: jsdom + mocked supabase/auth. Live RLS denial NOT CLAIMED —
// RLS remains the server source of truth; this proves the client gate only.
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterContextProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RozenxProvider } from "@/components/rozenx/provider";
import { useTranslation } from "react-i18next";
import { registerAdminI18n } from "@/lib/i18n/admin";

function AdminI18nBridge({ children }: { children: React.ReactNode }) {
  const { i18n } = useTranslation();
  registerAdminI18n(i18n);
  return <>{children}</>;
}
import { RoleGate } from "@/components/admin/role-gate";
import { SaveBar } from "@/components/admin/save-bar";
import { StatCard } from "@/components/admin/stat-card";
import LeadsScreen from "@/components/admin/screens/leads-screen";
import AnalyticsScreen from "@/components/admin/screens/analytics-screen";
import UsersScreen from "@/components/admin/screens/users-screen";
import AuditScreen from "@/components/admin/screens/audit-screen";
import LeadDetailScreen from "@/components/admin/screens/lead-detail-screen";
import SettingsScreen from "@/components/admin/screens/settings-screen";
import SectionsContentScreen from "@/components/admin/screens/content/sections-screen";
import ServicesContentScreen from "@/components/admin/screens/content/services-screen";

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  role: "super_admin" as string,
}));

vi.mock("@/lib/admin/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/admin/auth")>();
  return {
    ...actual,
    useAdminAuth: () => ({
      session: { access_token: "tok", user: { id: "u-1" } },
      profile: {
        id: "u-1",
        email: "u@example.com",
        full_name: "Test User",
        role: h.role,
        is_active: true,
      },
      role: h.role,
      status: "authed" as const,
      sessionExpired: false,
      refresh: vi.fn(async () => undefined),
      signOut: vi.fn(async () => undefined),
    }),
  };
});

vi.mock("@/config/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config/env")>();
  return { ...actual, isSupabaseConfigured: true };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(async () => ({ error: null })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    rpc: (...args: unknown[]) => h.rpc(...args),
    from: (table: string) => h.from(table),
    storage: {
      from: vi.fn(() => ({ upload: vi.fn(), getPublicUrl: () => ({ data: { publicUrl: "" } }) })),
    },
  },
}));

function buildQuery(data: unknown[] = []) {
  const promise = Promise.resolve({ data, error: null, count: data.length });
  const chain: Record<string, unknown> = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: data[0] ?? null, error: null }),
    single: vi.fn().mockResolvedValue({ data: data[0] ?? null, error: null }),
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
  };
  return chain;
}

const settingsFixture = {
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
  vi.clearAllMocks();
  h.role = "super_admin";
  h.rpc.mockImplementation(async (fn: string) => {
    if (fn === "get_site_settings") return { data: settingsFixture, error: null };
    if (fn === "get_dashboard_metrics")
      return {
        data: { inquiries_by_status: { new: 1 }, unique_sessions_range: 10, daily_trend: [] },
        error: null,
      };
    return { data: null, error: null };
  });
  h.from.mockImplementation((table: string) => {
    if (table === "profiles")
      return buildQuery([
        {
          id: "u-1",
          email: "u@example.com",
          full_name: "Test User",
          role: "super_admin",
          is_active: true,
          invited_by: null,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ]);
    if (table === "sections_visibility")
      return buildQuery([
        {
          id: "s-contact",
          section_id: "contact",
          is_visible: false,
          updated_by: "u@example.com",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ]);
    return buildQuery([]);
  });
});

function renderWithProviders(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const stub = () => null;
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/admin", component: stub }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/leads", component: stub }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/leads/$id", component: stub }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/analytics", component: stub }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/users", component: stub }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/audit", component: stub }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/settings", component: stub }),
    ]),
    history: createMemoryHistory({ initialEntries: ["/admin"] }),
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RozenxProvider>
        <AdminI18nBridge>
          <RouterContextProvider router={router}>{ui}</RouterContextProvider>
        </AdminI18nBridge>
      </RozenxProvider>
    </QueryClientProvider>,
  );
}

const fromTables = () => h.from.mock.calls.map(([t]) => String(t));
const rpcNames = () => h.rpc.mock.calls.map(([fn]) => String(fn));

describe("route denial matrix — AccessDenied + zero fetches", () => {
  it("content_editor denied Leads: no inquiries fetch, no RPC", async () => {
    h.role = "content_editor";
    renderWithProviders(<LeadsScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("inquiries");
    expect(rpcNames()).not.toContain("update_lead_status");
  });

  it("content_editor denied Analytics: get_dashboard_metrics never called", async () => {
    h.role = "content_editor";
    renderWithProviders(<AnalyticsScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(rpcNames()).not.toContain("get_dashboard_metrics");
  });

  it("content_editor denied Users: profiles never fetched", async () => {
    h.role = "content_editor";
    renderWithProviders(<UsersScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("profiles");
  });

  it("content_editor denied Audit: audit_logs never fetched", async () => {
    h.role = "content_editor";
    renderWithProviders(<AuditScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("audit_logs");
  });

  it("viewer denied Leads (no inquiries read)", async () => {
    h.role = "viewer";
    renderWithProviders(<LeadsScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("inquiries");
  });

  it("viewer denied Users + Audit", async () => {
    h.role = "viewer";
    renderWithProviders(<UsersScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("profiles");
  });

  it("viewer denied Audit log fetch", async () => {
    h.role = "viewer";
    renderWithProviders(<AuditScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("audit_logs");
  });

  it("lead_manager denied Users", async () => {
    h.role = "lead_manager";
    renderWithProviders(<UsersScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("profiles");
  });

  it("lead_manager denied Audit log", async () => {
    h.role = "lead_manager";
    renderWithProviders(<AuditScreen />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(fromTables()).not.toContain("audit_logs");
  });

  it("viewer denied Lead detail route", async () => {
    h.role = "viewer";
    // LeadDetailScreen reads useParams, so mount it as the $id route component.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 0 } },
    });
    const rootRoute = createRootRoute({ component: () => <Outlet /> });
    const router = createRouter({
      routeTree: rootRoute.addChildren([
        createRoute({
          getParentRoute: () => rootRoute,
          path: "/admin/leads/$id",
          component: LeadDetailScreen,
        }),
      ]),
      history: createMemoryHistory({ initialEntries: ["/admin/leads/i-1"] }),
    });
    const { RouterProvider } = await import("@tanstack/react-router");
    render(
      <QueryClientProvider client={queryClient}>
        <RozenxProvider>
          <AdminI18nBridge>
            <RouterProvider router={router} />
          </AdminI18nBridge>
        </RozenxProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(screen.getByText(/Signed in as Viewer/i)).toBeInTheDocument();
    expect(fromTables()).not.toContain("inquiries");
  });

  it("positive control: lead_manager admitted to Analytics fires the metrics RPC", async () => {
    h.role = "lead_manager";
    renderWithProviders(<AnalyticsScreen />);
    await waitFor(() => expect(rpcNames()).toContain("get_dashboard_metrics"));
    expect(screen.queryByText("Access denied")).not.toBeInTheDocument();
  });

  it("positive control: super_admin admitted to Users fetches profiles", async () => {
    h.role = "super_admin";
    renderWithProviders(<UsersScreen />);
    expect(await screen.findByText(/Staff accounts/i)).toBeInTheDocument();
    await waitFor(() => expect(fromTables()).toContain("profiles"));
  });
});

describe("control-level disabled-with-reason", () => {
  it("SaveBar readOnly renders the reason and no Save/Discard buttons", () => {
    renderWithProviders(
      <SaveBar
        dirty
        onSave={vi.fn()}
        onDiscard={vi.fn()}
        readOnly
        readOnlyNote="Read-only for your role"
      />,
    );
    expect(screen.getByText("Read-only for your role")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Save$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Discard/i })).not.toBeInTheDocument();
  });

  it("StatCard disabledReason: aria-disabled, lock reason, no drill link", () => {
    renderWithProviders(
      <StatCard
        label="Inquiries"
        value={3}
        disabledReason="Read-only for your role"
        href="/admin/leads"
      />,
    );
    expect(screen.getByText("Read-only for your role")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    const card = screen.getByText("Inquiries").closest("[aria-disabled]");
    expect(card).toHaveAttribute("aria-disabled", "true");
  });

  it("StatCard with href drills (positive control)", () => {
    renderWithProviders(<StatCard label="Inquiries" value={3} href="/admin/leads" />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/admin/leads");
  });

  it("settings: viewer is read-only with reason and no Save button", async () => {
    h.role = "viewer";
    renderWithProviders(<SettingsScreen />);
    expect(
      (await screen.findAllByText(/Read-only for lead_manager and viewer roles/i)).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Save$/i })).not.toBeInTheDocument();
  });

  it("settings: lead_manager is read-only with reason and no Save button", async () => {
    h.role = "lead_manager";
    renderWithProviders(<SettingsScreen />);
    expect(
      (await screen.findAllByText(/Read-only for lead_manager and viewer roles/i)).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Save$/i })).not.toBeInTheDocument();
  });

  it("settings: super_admin sees Save (positive control)", async () => {
    h.role = "super_admin";
    renderWithProviders(<SettingsScreen />);
    expect(await screen.findByRole("button", { name: /^Save$/i })).toBeInTheDocument();
  });

  it("sections: contact-off warning renders for viewer; toggles disabled with visible lock reason (F1/C3)", async () => {
    h.role = "viewer";
    renderWithProviders(<SectionsContentScreen />);
    expect(
      await screen.findByText(/Contact section hidden — the inquiry form is not reachable/i),
    ).toBeInTheDocument();
    const toggle = screen.getByRole("switch", { name: /Toggle contact/i });
    expect(toggle).toBeDisabled();
    expect((await screen.findAllByText(/Read-only for your role/i)).length).toBeGreaterThan(0);
  });

  it("services: viewer sees disabled fields with reason; content_editor Delete is super-gated (F1/F3)", async () => {
    h.from.mockImplementation((table: string) => {
      if (table === "services")
        return buildQuery([
          {
            id: "svc-1",
            title_en: "Advisory",
            title_ar: "استشارات",
            slug: "advisory",
            sort_order: 1,
            is_published: true,
          },
        ]);
      return buildQuery([]);
    });
    h.role = "viewer";
    const { unmount } = renderWithProviders(<ServicesContentScreen />);
    const titleInput = await screen.findByLabelText(/Title EN/i);
    expect(titleInput).toBeDisabled();
    expect(screen.getByRole("button", { name: /Delete/i })).toBeDisabled();
    expect((await screen.findAllByText(/Read-only for your role/i)).length).toBeGreaterThan(0);
    unmount();

    h.role = "content_editor";
    renderWithProviders(<ServicesContentScreen />);
    expect(await screen.findByLabelText(/Title EN/i)).not.toBeDisabled();
    // SEC F3: Delete stays super_admin-only even for writers.
    expect(screen.getByRole("button", { name: /Delete/i })).toBeDisabled();
    expect(screen.getByText(/Only super administrators can delete rows/i)).toBeInTheDocument();
  });

  it("RoleGate probe: denied subtree component function never invoked", async () => {
    h.role = "viewer";
    const probe = vi.fn(() => <div>PROBE CHILD</div>);
    renderWithProviders(
      <RoleGate allowed={["super_admin"]}>{React.createElement(probe)}</RoleGate>,
    );
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(probe).not.toHaveBeenCalled();
  });
});
