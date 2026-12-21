// QA-W3-01 route guards + role landings (mock seam only).
// Evidence kind: jsdom render with mocked useAdminAuth. Live RLS NOT CLAIMED.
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
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RozenxProvider } from "@/components/rozenx/provider";
import { AdminI18nBridge } from "./admin-i18n-bridge";
import { AdminShell } from "@/components/admin/admin-shell";
import { RoleGate } from "@/components/admin/role-gate";
import { roleLanding, type AdminRole } from "@/lib/admin/auth";

const h = vi.hoisted(() => ({
  role: "super_admin" as AdminRole | null,
  status: "authed" as string,
}));

vi.mock("@/lib/admin/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/admin/auth")>();
  return {
    ...actual,
    useAdminAuth: () => ({
      session: null,
      profile: null,
      role: h.role,
      status: h.status,
      sessionExpired: false,
      refresh: vi.fn(async () => undefined),
      signOut: vi.fn(async () => undefined),
    }),
  };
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
    rpc: vi.fn(async () => ({ data: null, error: null })),
    from: vi.fn(),
  },
}));

const ADMIN_PATHS = [
  "/admin",
  "/admin/leads",
  "/admin/analytics",
  "/admin/users",
  "/admin/audit",
  "/admin/settings",
  "/admin/profile",
  "/admin/login",
  "/admin/content/hero",
  "/admin/content/services",
  "/admin/content/solutions",
  "/admin/content/process",
  "/admin/content/portfolio",
  "/admin/content/faq",
  "/admin/content/navigation",
  "/admin/content/seo",
  "/admin/content/sections",
];

function renderWithShell(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const stub = () => null;
  const router = createRouter({
    routeTree: rootRoute.addChildren(
      ADMIN_PATHS.map((path) =>
        createRoute({ getParentRoute: () => rootRoute, path, component: stub }),
      ),
    ),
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

beforeEach(() => {
  h.role = "super_admin";
  h.status = "authed";
});

describe("sidebar visibility per role (AdminShell)", () => {
  it("super_admin sees Leads, Analytics, Users and Audit log", () => {
    renderWithShell(<AdminShell>body</AdminShell>);
    for (const [name, href] of [
      ["Leads", "/admin/leads"],
      ["Analytics", "/admin/analytics"],
      ["Users", "/admin/users"],
      ["Audit log", "/admin/audit"],
    ] as const) {
      expect(screen.getByRole("link", { name }), name).toHaveAttribute("href", href);
    }
  });

  it("lead_manager sees Leads + Analytics but not Users/Audit", () => {
    h.role = "lead_manager";
    renderWithShell(<AdminShell>body</AdminShell>);
    expect(screen.getByRole("link", { name: "Leads" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Analytics" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Audit log" })).not.toBeInTheDocument();
  });

  it("content_editor sees no ops links but keeps Content + Settings", () => {
    h.role = "content_editor";
    renderWithShell(<AdminShell>body</AdminShell>);
    expect(screen.queryByRole("link", { name: "Leads" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Analytics" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Audit log" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hero" })).toHaveAttribute(
      "href",
      "/admin/content/hero",
    );
    expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
  });

  it("viewer sees Analytics only among ops links", () => {
    h.role = "viewer";
    renderWithShell(<AdminShell>body</AdminShell>);
    expect(screen.getByRole("link", { name: "Analytics" })).toHaveAttribute(
      "href",
      "/admin/analytics",
    );
    expect(screen.queryByRole("link", { name: "Leads" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Audit log" })).not.toBeInTheDocument();
  });

  it.each(["super_admin", "lead_manager", "content_editor", "viewer"] as const)(
    "%s sees the Content group (Hero link)",
    (role) => {
      h.role = role;
      renderWithShell(<AdminShell>body</AdminShell>);
      expect(screen.getByRole("link", { name: "Hero" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Sections" })).toBeInTheDocument();
    },
  );

  it("renders the skip link to #admin-main", () => {
    renderWithShell(<AdminShell>body</AdminShell>);
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#admin-main",
    );
    expect(screen.getByText("body")).toBeInTheDocument();
  });
});

describe("role landings", () => {
  it.each([
    ["super_admin", "/admin"],
    ["lead_manager", "/admin"],
    ["content_editor", "/admin"],
    ["viewer", "/admin/analytics"],
  ] as const)("roleLanding(%s) = %s", (role, expected) => {
    expect(roleLanding(role as AdminRole)).toBe(expected);
  });

  it("null role lands on login", () => {
    expect(roleLanding(null)).toBe("/admin/login");
  });
});

describe("RoleGate AccessDenied probe", () => {
  it("viewer denied from a super_admin gate: child never mounts, copy names both roles", () => {
    h.role = "viewer";
    const child = vi.fn(() => <div>PROTECTED CHILD</div>);
    renderWithShell(<RoleGate allowed={["super_admin"]}>{React.createElement(child)}</RoleGate>);
    expect(child).not.toHaveBeenCalled();
    expect(screen.queryByText("PROTECTED CHILD")).not.toBeInTheDocument();
    expect(screen.getByText("Access denied")).toBeInTheDocument();
    expect(screen.getByText(/Signed in as Viewer/i)).toBeInTheDocument();
    expect(screen.getByText(/Required role\(s\): Super admin/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return to your home" })).toHaveAttribute(
      "href",
      "/admin/analytics",
    );
  });

  it("content_editor denied from leads gate names Super admin / Lead manager as required", () => {
    h.role = "content_editor";
    renderWithShell(
      <RoleGate allowed={["super_admin", "lead_manager"]}>
        <div>LEADS CHILD</div>
      </RoleGate>,
    );
    expect(screen.queryByText("LEADS CHILD")).not.toBeInTheDocument();
    expect(screen.getByText(/Signed in as Content editor/i)).toBeInTheDocument();
    expect(screen.getByText(/Super admin \/ Lead manager/i)).toBeInTheDocument();
  });

  it("denied URL is never echoed as a post-login target", () => {
    h.role = "viewer";
    const { container } = renderWithShell(
      <RoleGate allowed={["super_admin"]}>
        <div>SECRET</div>
      </RoleGate>,
    );
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).not.toContain("/admin/users");
    expect(hrefs.some((h) => h?.includes("redirect"))).toBe(false);
    expect(container.textContent).not.toContain("/admin/users");
  });

  it("signed-out (null role) renders AccessDenied instead of the child", () => {
    h.role = null;
    h.status = "anon";
    renderWithShell(
      <RoleGate allowed={["super_admin", "lead_manager", "content_editor", "viewer"]}>
        <div>ANY-ROLE CHILD</div>
      </RoleGate>,
    );
    expect(screen.queryByText("ANY-ROLE CHILD")).not.toBeInTheDocument();
    expect(screen.getByText("Access denied")).toBeInTheDocument();
    expect(screen.getByText(/Signed in as Unknown role/i)).toBeInTheDocument();
  });

  it("admitted role mounts the child", () => {
    h.role = "lead_manager";
    renderWithShell(
      <RoleGate allowed={["super_admin", "lead_manager"]}>
        <div>ADMITTED CHILD</div>
      </RoleGate>,
    );
    expect(screen.getByText("ADMITTED CHILD")).toBeInTheDocument();
  });
});
