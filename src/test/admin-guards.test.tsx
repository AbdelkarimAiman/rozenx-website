import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { RozenxProvider } from "@/components/rozenx/provider";
import { AdminI18nBridge } from "./admin-i18n-bridge";
import { AuthProvider } from "@/lib/admin/auth-context";
import { roleLanding, useAdminAuth, type AdminProfile, type AdminRole } from "@/lib/admin/auth";
import { RoleGate } from "@/components/admin/role-gate";
import UsersScreen from "@/components/admin/screens/users-screen";
import LeadsScreen from "@/components/admin/screens/leads-screen";
import AnalyticsScreen from "@/components/admin/screens/analytics-screen";
import LoginCardProbe from "./admin-login-probe";
import { routeTree } from "@/routeTree.gen";

// Controlled Supabase seam: auth resolution + own-profile read.
const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(() => ({
    data: { subscription: { unsubscribe: vi.fn() } },
  })),
  maybeSingle: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: h.getSession,
      signInWithPassword: h.signInWithPassword,
      signOut: h.signOut,
      onAuthStateChange: h.onAuthStateChange,
    },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: h.maybeSingle }),
      }),
    }),
  },
}));

function profile(overrides: Partial<AdminProfile> = {}): AdminProfile {
  return {
    id: "user-1",
    email: "user@example.com",
    full_name: "Test User",
    role: "viewer",
    is_active: true,
    invited_by: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  } as AdminProfile;
}

function sessionFor(userId = "user-1") {
  return { user: { id: userId }, access_token: "tok" };
}

function mockAuthed(role: AdminRole, overrides: Partial<AdminProfile> = {}) {
  h.getSession.mockResolvedValue({ data: { session: sessionFor() }, error: null });
  h.maybeSingle.mockResolvedValue({ data: profile({ role, ...overrides }), error: null });
}

function mockAnon() {
  h.getSession.mockResolvedValue({ data: { session: null }, error: null });
}

function AuthProbe() {
  const auth = useAdminAuth();
  return <span data-testid="status">{`${auth.status}:${auth.role ?? "none"}`}</span>;
}

/** Minimal code-based tree so Link/AccessDenied get router context. */
function renderWithProviders(ui: ReactNode) {
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <>{ui}</>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <RozenxProvider>
        <AdminI18nBridge>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </AdminI18nBridge>
      </RozenxProvider>
    </QueryClientProvider>,
  );
  return { router, ...utils };
}

beforeEach(() => {
  vi.clearAllMocks();
  h.onAuthStateChange.mockImplementation(() => ({
    data: { subscription: { unsubscribe: vi.fn() } },
  }));
  h.signOut.mockResolvedValue({ error: null });
});

describe("roleLanding (locked §1.2 matrix)", () => {
  it("lands super_admin and lead_manager on /admin metrics", () => {
    expect(roleLanding("super_admin")).toBe("/admin");
    expect(roleLanding("lead_manager")).toBe("/admin");
  });
  it("lands content_editor on /admin (content variant)", () => {
    expect(roleLanding("content_editor")).toBe("/admin");
  });
  it("lands viewer on /admin/analytics", () => {
    expect(roleLanding("viewer")).toBe("/admin/analytics");
  });
  it("falls back to /admin/login when role is null", () => {
    expect(roleLanding(null)).toBe("/admin/login");
  });
});

describe("AuthProvider states", () => {
  it("starts in loading (skeleton) before resolution — no premature redirect", async () => {
    let resolveSession: (v: unknown) => void = () => undefined;
    h.getSession.mockImplementation(
      () =>
        new Promise((res) => {
          resolveSession = res;
        }),
    );
    renderWithProviders(<AuthProbe />);
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("loading:none"));
    resolveSession({ data: { session: null }, error: null });
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("anon:none"));
  });

  it("resolves authed + role from an active profile", async () => {
    mockAuthed("lead_manager");
    renderWithProviders(<AuthProbe />);
    await waitFor(() =>
      expect(screen.getByTestId("status").textContent).toBe("authed:lead_manager"),
    );
  });

  it("treats a missing profile as suspended (RLS own-read hides inactive rows)", async () => {
    h.getSession.mockResolvedValue({ data: { session: sessionFor() }, error: null });
    h.maybeSingle.mockResolvedValue({ data: null, error: null });
    renderWithProviders(<AuthProbe />);
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("suspended:none"));
  });

  it("treats an inactive profile as suspended", async () => {
    mockAuthed("viewer", { is_active: false });
    renderWithProviders(<AuthProbe />);
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("suspended:none"));
  });

  it("surfaces profile-fetch failures as error (retry panel path)", async () => {
    h.getSession.mockResolvedValue({ data: { session: sessionFor() }, error: null });
    h.maybeSingle.mockResolvedValue({ data: null, error: { message: "network down" } });
    renderWithProviders(<AuthProbe />);
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("error:none"));
  });
});

describe("RoleGate matrix (spec A2/A3.1)", () => {
  it("viewer on Users sees AccessDenied naming super_admin + signed-in role, guarded subtree never mounts", async () => {
    mockAuthed("viewer");
    let childMounts = 0;
    function GuardedChild() {
      childMounts += 1;
      return <div>secret-users</div>;
    }
    renderWithProviders(
      <RoleGate allowed={["super_admin"]}>
        <GuardedChild />
      </RoleGate>,
    );
    await waitFor(() => expect(screen.getByText(/Access denied/i)).toBeInTheDocument());
    expect(screen.getByText(/Super admin/)).toBeInTheDocument();
    expect(screen.getByText(/Viewer/)).toBeInTheDocument();
    expect(screen.queryByText("secret-users")).toBeNull();
    expect(childMounts).toBe(0);
  });

  it("content_editor is denied Users (super_admin only)", async () => {
    mockAuthed("content_editor");
    renderWithProviders(<UsersScreen />);
    await waitFor(() => expect(screen.getByText(/Access denied/i)).toBeInTheDocument());
  });

  it("super_admin admitted to Users (real screen wiring)", async () => {
    mockAuthed("super_admin");
    renderWithProviders(<UsersScreen />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Users" })).toBeInTheDocument());
  });

  it("viewer admitted to Analytics, content_editor denied (real screen wiring)", async () => {
    mockAuthed("viewer");
    const first = renderWithProviders(<AnalyticsScreen />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Analytics" })).toBeInTheDocument(),
    );
    first.unmount();

    mockAuthed("content_editor");
    renderWithProviders(<AnalyticsScreen />);
    await waitFor(() => expect(screen.getByText(/Access denied/i)).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "Analytics" })).toBeNull();
  });

  it("viewer denied Leads; lead_manager admitted (real screen wiring)", async () => {
    mockAuthed("viewer");
    const first = renderWithProviders(<LeadsScreen />);
    await waitFor(() => expect(screen.getByText(/Access denied/i)).toBeInTheDocument());
    first.unmount();

    mockAuthed("lead_manager");
    renderWithProviders(<LeadsScreen />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Leads" })).toBeInTheDocument());
  });
});

describe("LoginCard error mapping (locked §1.4)", () => {
  async function renderLogin() {
    const utils = render(<LoginCardProbe />);
    await waitFor(() => screen.getByLabelText(/Email/i));
    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(document.getElementById("admin-login-password")!, {
      target: { value: "secret" },
    });
    return utils;
  }

  function submit() {
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
  }

  it("shows the generic message for credential failures (never field-specific)", async () => {
    mockAnon();
    h.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Invalid login credentials" },
    });
    await renderLogin();
    submit();
    await waitFor(() =>
      expect(screen.getByText(/Email or password is incorrect/i)).toBeInTheDocument(),
    );
  });

  it("passes rate-limit text through verbatim", async () => {
    mockAnon();
    h.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Too many requests, please retry later" },
    });
    await renderLogin();
    submit();
    await waitFor(() =>
      expect(screen.getByText(/Too many requests, please retry later/i)).toBeInTheDocument(),
    );
  });

  it("signs out and shows the suspended notice when the profile is unreadable", async () => {
    mockAnon();
    h.signInWithPassword.mockResolvedValue({
      data: { user: { id: "user-1" }, session: sessionFor() },
      error: null,
    });
    h.maybeSingle.mockResolvedValue({ data: null, error: null });
    await renderLogin();
    submit();
    await waitFor(() => expect(screen.getByText(/suspended/i)).toBeInTheDocument());
    expect(h.signOut).toHaveBeenCalled();
  });

  it("lands a viewer on /admin/analytics after successful sign-in", async () => {
    mockAnon();
    h.signInWithPassword.mockResolvedValue({
      data: { user: { id: "user-1" }, session: sessionFor() },
      error: null,
    });
    h.maybeSingle.mockResolvedValue({ data: profile({ role: "viewer" }), error: null });
    let captured: { to: string } | null = null;
    render(
      <LoginCardProbe
        onNavigate={(opts) => {
          captured = opts;
        }}
      />,
    );
    await waitFor(() => screen.getByLabelText(/Email/i));
    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(document.getElementById("admin-login-password")!, {
      target: { value: "secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(captured?.to).toBe("/admin/analytics"));
  });
});

describe("Admin layout guards (real route tree, SSR-safe redirect)", () => {
  it("signed-out deep link to /admin/leads lands on the login form (no loop)", async () => {
    mockAnon();
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory({ initialEntries: ["/admin/leads"] }),
    });
    render(
      <QueryClientProvider
        client={
          new QueryClient({
            defaultOptions: { queries: { retry: false, staleTime: 0 } },
          })
        }
      >
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await waitFor(
      () => {
        expect(router.state.location.pathname).toBe("/admin/login");
        expect(screen.getByLabelText(/Email/i)).toBeInTheDocument();
      },
      { timeout: 8000 },
    );
  });
});
