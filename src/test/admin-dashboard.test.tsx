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
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { AuthProvider } from "@/lib/admin/auth-context";
import { roleLanding, type AdminRole } from "@/lib/admin/auth";
import { RozenxProvider } from "@/components/rozenx/provider";
import { AdminI18nBridge } from "./admin-i18n-bridge";

import DashboardScreen from "@/components/admin/screens/dashboard-screen";
import AnalyticsScreen from "@/components/admin/screens/analytics-screen";

// Controlled Supabase seam: RPC (metrics) + PostgREST (sections/content/inquiries).
const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  getSession: vi.fn(),
  role: "super_admin" as AdminRole,
}));

vi.mock("@/lib/admin/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/admin/auth")>();
  return {
    ...actual,
    useAdminAuth: () => ({
      session: null,
      profile: null,
      role: h.role,
      status: "authed" as const,
    }),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => h.getSession(...args),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    rpc: (...args: unknown[]) => h.rpc(...args),
    from: (table: string) => h.from(table),
  },
}));

const emptyQuery = buildQuery([]);

const sections = [
  { section_id: "hero", is_visible: true },
  { section_id: "services", is_visible: true },
  { section_id: "solutions", is_visible: false },
  { section_id: "process", is_visible: true },
  { section_id: "portfolio", is_visible: true },
  { section_id: "faq", is_visible: true },
  { section_id: "contact", is_visible: true },
  { section_id: "footer", is_visible: true },
];

function buildQuery(data: unknown[]) {
  const promise = Promise.resolve({ data, error: null });
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: {
        id: "u-1",
        email: "u@example.com",
        full_name: "Test User",
        role: h.role,
        is_active: true,
        invited_by: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    }),
    single: vi.fn().mockResolvedValue({
      data: {
        id: "u-1",
        email: "u@example.com",
        full_name: "Test User",
        role: h.role,
        is_active: true,
        invited_by: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    }),
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  h.getSession.mockResolvedValue({
    data: { session: { user: { id: "u-1" }, access_token: "tok" } },
    error: null,
  });
  h.role = "super_admin";
  h.rpc.mockResolvedValue({
    data: {
      inquiries_by_status: { new: 2, in_review: 1, contacted: 3, won: 5 },
      unique_sessions_range: 50,
      daily_trend: [
        { date: "2026-01-01", page_views: 100, inquiries: 2 },
        { date: "2026-01-02", page_views: 80, inquiries: 1 },
      ],
    },
    error: null,
  });
  h.from.mockImplementation((table: string) => {
    if (table === "sections_visibility") return buildQuery(sections);
    if (table === "inquiries")
      return buildQuery([
        {
          id: "i-1",
          full_name: "Ada Lovelace",
          company: "Acme",
          project_type: "web",
          status: "new",
          created_at: "2026-01-02T10:00:00Z",
        },
      ]);
    return emptyQuery;
  });
});

function renderWithProviders(ui: React.ReactNode, initialEntry = "/admin") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const stub = () => null;
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/admin", component: () => <>{ui}</> }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/leads", component: stub }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/admin/leads/$id",
        component: stub,
      }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/admin/content/sections",
        component: stub,
      }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/analytics", component: stub }),
    ]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RozenxProvider>
          <AdminI18nBridge>
            <RouterContextProvider router={router}>{ui}</RouterContextProvider>
          </AdminI18nBridge>
        </RozenxProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router };
}

describe("Dashboard — content_editor (no metrics RPC)", () => {
  it("never calls get_dashboard_metrics (42501 by design)", async () => {
    h.role = "content_editor";
    renderWithProviders(<DashboardScreen />);
    await waitFor(() => expect(screen.getByText(/Sections at a glance/i)).toBeInTheDocument());
    const metricCalls = h.rpc.mock.calls.filter(([fn]) => String(fn) === "get_dashboard_metrics");
    expect(metricCalls).toHaveLength(0);
    await waitFor(() => expect(screen.getAllByText("On")).toHaveLength(7));
    await waitFor(() => expect(screen.getAllByText("Off")).toHaveLength(1));
  });

  it("renders recently updated content and AR-missing coverage", async () => {
    h.role = "content_editor";
    renderWithProviders(<DashboardScreen />);
    await waitFor(() => expect(screen.getByText(/Recently updated content/i)).toBeInTheDocument());
    expect(screen.getByText(/Published rows missing Arabic/i)).toBeInTheDocument();
  });
});

describe("Dashboard — viewer (no inquiries table)", () => {
  it("never queries the inquiries table", async () => {
    h.role = "viewer";
    renderWithProviders(<DashboardScreen />);
    await waitFor(() =>
      expect(screen.getAllByText("Read-only for your role").length).toBeGreaterThan(0),
    );
    const tables = h.from.mock.calls.map(([t]) => String(t));
    expect(tables).not.toContain("inquiries");
  });
});

describe("Dashboard — super_admin/lead_manager metrics", () => {
  it("renders drillable cards and latest inquiries", async () => {
    renderWithProviders(<DashboardScreen />);
    await waitFor(() => expect(screen.getByText(/Latest inquiries/i)).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(/Ada Lovelace/)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /View all leads/i })).toBeInTheDocument();
  });
});

describe("Analytics — range RPC param", () => {
  it("calls get_dashboard_metrics with the selected p_days", async () => {
    h.role = "viewer";
    renderWithProviders(<AnalyticsScreen />);
    await waitFor(() =>
      expect(h.rpc.mock.calls.some(([fn]) => String(fn) === "get_dashboard_metrics")).toBe(true),
    );
    expect(h.rpc.mock.calls.some(([, args]) => (args as { p_days?: number }).p_days === 30)).toBe(
      true,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("radio", { name: /90 days/i }));
    });
    await waitFor(() =>
      expect(h.rpc.mock.calls.some(([, args]) => (args as { p_days?: number }).p_days === 90)).toBe(
        true,
      ),
    );
  });

  it("guards divide-by-zero conversion as 0%", async () => {
    h.role = "super_admin";
    h.rpc.mockResolvedValue({
      data: {
        inquiries_by_status: { new: 1 },
        unique_sessions_range: 0,
        daily_trend: [],
      },
      error: null,
    });
    renderWithProviders(<AnalyticsScreen />);
    await waitFor(() => expect(screen.getByText(/0\.0%/)).toBeInTheDocument());
  });

  it("shows EmptyState when the range is empty", async () => {
    h.role = "viewer";
    h.rpc.mockResolvedValue({
      data: { inquiries_by_status: {}, unique_sessions_range: 0, daily_trend: [] },
      error: null,
    });
    renderWithProviders(<AnalyticsScreen />);
    await waitFor(() => expect(screen.getByText(/No data for this range/i)).toBeInTheDocument());
  });
});

describe("role landing helper", () => {
  it.each([
    ["super_admin" as AdminRole, "/admin"],
    ["lead_manager" as AdminRole, "/admin"],
    ["content_editor" as AdminRole, "/admin"],
    ["viewer" as AdminRole, "/admin/analytics"],
  ])("maps %s to %s", (role, expected) => {
    expect(roleLanding(role)).toBe(expected);
  });
});
