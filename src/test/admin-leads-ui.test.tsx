// QA-W3-03 admin leads UI: pipeline legality, bulk legality, CSV confirm
// dialog, read-only/aria seams. Mock seams only — live RLS/RPC enforcement
// NOT CLAIMED (that is the server source of truth).
import * as React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { RozenxProvider } from "@/components/rozenx/provider";
import { AdminI18nBridge } from "./admin-i18n-bridge";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterContextProvider,
} from "@tanstack/react-router";
import { legalNext } from "@/lib/admin/leads";
import { LeadDetailContent } from "@/components/admin/screens/lead-detail-screen";
import LeadsScreen from "@/components/admin/screens/leads-screen";
import SectionsContentScreen from "@/components/admin/screens/content/sections-screen";
import { BilingualEditor } from "@/components/admin/bilingual-editor";
import { SaveBar } from "@/components/admin/save-bar";
import { StatCard } from "@/components/admin/stat-card";
import { FormField } from "@/components/admin/form-field";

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
      from: vi.fn(() => ({
        upload: vi.fn(),
        getPublicUrl: () => ({ data: { publicUrl: "" } }),
      })),
    },
  },
}));

function buildQuery(data: unknown[]) {
  const promise = Promise.resolve({ data, error: null, count: data.length });
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: data[0] ?? null, error: null }),
    single: vi.fn().mockResolvedValue({ data: data[0] ?? null, error: null }),
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
  };
}

const LEAD: Record<string, unknown> = {
  id: "i-1",
  full_name: "Ada Lovelace",
  email: "ada@example.com",
  phone: "+15550001111",
  company: "Acme",
  project_type: "web",
  solution_interest: "audit",
  budget_range: "10k-50k",
  timeline: "q1",
  message: "hello world",
  status: "new",
  source_locale: "en",
  referral_source: "search",
  attachment_url: null,
  internal_notes: null,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  h.role = "super_admin";
  h.rpc.mockResolvedValue({ data: null, error: null });
  h.from.mockImplementation((table: string) => {
    if (table === "inquiries") return buildQuery([LEAD]);
    if (table === "audit_logs") return buildQuery([]);
    return buildQuery([]);
  });
});

// Radix Select pointer-capture APIs are absent in jsdom (per-file stub).
const proto = Element.prototype;
if (typeof proto.hasPointerCapture !== "function") {
  proto.hasPointerCapture = () => false;
}
if (typeof proto.setPointerCapture !== "function") {
  proto.setPointerCapture = () => undefined;
}
if (typeof proto.releasePointerCapture !== "function") {
  proto.releasePointerCapture = () => undefined;
}
if (typeof proto.scrollIntoView !== "function") {
  proto.scrollIntoView = () => undefined;
}

const rpcCall = (fn: string) => h.rpc.mock.calls.find(([name]) => String(name) === fn)?.[1];

const activate = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.pointerDown(el);
  fireEvent.click(el);
};

async function openSelect(el: HTMLElement) {
  await act(async () => {
    activate(el);
  });
}

async function renderLeadDetail(id = "i-1") {
  renderWithProviders(<LeadDetailContent leadId={id} />);
  await waitFor(() => expect(screen.getByText("Ada Lovelace")).toBeInTheDocument());
}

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
    ]),
    history: createMemoryHistory({ initialEntries: ["/admin/leads"] }),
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

describe("LeadDetailContent pipeline (legal targets only)", () => {
  it("new lead offers exactly In review and Archived", async () => {
    await renderLeadDetail();
    await openSelect(screen.getByRole("combobox", { name: /Status/i }));
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent).sort()).toEqual(["Archived", "In review"]);
  });

  it("won lead offers only Archived", async () => {
    h.from.mockImplementation((table: string) =>
      table === "inquiries" ? buildQuery([{ ...LEAD, status: "won" }]) : buildQuery([]),
    );
    await renderLeadDetail();
    await openSelect(screen.getByRole("combobox", { name: /Status/i }));
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Archived"]);
  });

  it("saving issues exactly one update_lead_status RPC with p_inquiry_id/p_status/notes", async () => {
    await renderLeadDetail();
    await openSelect(screen.getByRole("combobox", { name: /Status/i }));
    fireEvent.click(await screen.findByRole("option", { name: /In review/ }));
    fireEvent.change(screen.getByLabelText(/Internal notes/i), {
      target: { value: "follow up" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() =>
      expect(h.rpc.mock.calls.some(([n]) => String(n) === "update_lead_status")).toBe(true),
    );
    const statusCalls = h.rpc.mock.calls.filter(([n]) => String(n) === "update_lead_status");
    expect(statusCalls).toHaveLength(1);
    const args = rpcCall("update_lead_status");
    expect(args.p_inquiry_id).toBe("i-1");
    expect(args.p_status).toBe("in_review");
    expect(args.p_internal_notes).toBe("follow up");
    await waitFor(() => expect(screen.getByText(/Last saved/)).toBeInTheDocument());
  });

  it("illegal targets (Won from new) are never offered as options", async () => {
    await renderLeadDetail();
    await openSelect(screen.getByRole("combobox", { name: /Status/i }));
    await screen.findAllByRole("option");
    await waitFor(() =>
      expect(screen.queryByRole("option", { name: /Won/ })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("option", { name: /Contacted/ })).not.toBeInTheDocument();
  });

  it("attachment present renders View attachment with expiry note", async () => {
    h.from.mockImplementation((table: string) =>
      table === "inquiries"
        ? buildQuery([{ ...LEAD, id: "i-2", attachment_url: "private/invoices/ada.pdf" }])
        : buildQuery([]),
    );
    await renderLeadDetail("i-2");
    expect(await screen.findByRole("button", { name: /View attachment/i })).toBeInTheDocument();
    expect(screen.getByText(/re-issued|expires/i)).toBeInTheDocument();
  });

  it("attachment absent hides the View attachment button", async () => {
    await renderLeadDetail();
    await waitFor(() => expect(screen.getByText("Ada Lovelace")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /View attachment/i })).not.toBeInTheDocument();
  });

  it("copy email writes to clipboard", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    await renderLeadDetail();
    fireEvent.click(screen.getByRole("button", { name: /Copy email/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("ada@example.com"));
  });

  it("activity fallback names super administrators for lead_manager", async () => {
    h.role = "lead_manager";
    await renderLeadDetail();
    expect(
      await screen.findByText(/Activity details are available to super administrators only/i),
    ).toBeInTheDocument();
  });

  it("pins dir=ltr on the source_locale row", async () => {
    await renderLeadDetail();
    const localeVal = screen.getAllByText("en").find((el) => el.getAttribute("dir") === "ltr");
    expect(localeVal).toBeTruthy();
  });
});

describe("legalNext table (5x5)", () => {
  it.each([
    ["new", ["in_review", "archived"]],
    ["in_review", ["contacted", "archived"]],
    ["contacted", ["won", "archived"]],
    ["won", ["archived"]],
    ["archived", ["in_review"]],
  ] as const)("legalNext(%s) = %j", (from, expected) => {
    expect(legalNext(from)).toEqual([...expected]);
  });

  it.each([
    ["new", "won"],
    ["new", "contacted"],
    ["in_review", "new"],
    ["contacted", "in_review"],
    ["won", "new"],
    ["archived", "won"],
  ] as const)("illegal pair %s -> %s", (from, to) => {
    expect(legalNext(from)).not.toContain(to);
  });

  it("no status transitions to itself", () => {
    for (const s of ["new", "in_review", "contacted", "won", "archived"]) {
      expect(legalNext(s)).not.toContain(s);
    }
  });

  it("unknown status has no targets", () => {
    expect(legalNext("bogus")).toEqual([]);
  });
});

describe("BilingualEditor: EN/AR parity, dir flip, counters", () => {
  it("EN textarea dir=ltr and AR textarea dir=rtl (field dir independent of UI locale)", async () => {
    renderWithProviders(
      <BilingualEditor
        label="Hero title"
        value={{ en: "Home", ar: "" }}
        onChange={vi.fn()}
        rows={2}
      />,
    );
    const enArea = screen.getByDisplayValue("Home");
    expect(enArea).toHaveAttribute("dir", "ltr");
    await act(async () => {
      activate(screen.getByRole("tab", { name: "AR" }));
    });
    const areas = screen.getAllByRole("textbox");
    const arArea = areas.find((a) => a.getAttribute("lang") === "ar");
    expect(arArea).toHaveAttribute("dir", "rtl");
  });

  it("shows the parity warning when EN filled and AR empty", () => {
    renderWithProviders(
      <BilingualEditor label="Hero title" value={{ en: "Home", ar: "  " }} onChange={vi.fn()} />,
    );
    expect(screen.getByText(/AR missing — public site falls back to EN/i)).toBeInTheDocument();
  });

  it("no parity warning when EN is empty (empty-save semantics)", () => {
    renderWithProviders(
      <BilingualEditor label="Hero title" value={{ en: "", ar: "" }} onChange={vi.fn()} />,
    );
    expect(
      screen.queryByText(/AR missing — public site falls back to EN/i),
    ).not.toBeInTheDocument();
  });

  it("no parity warning when both sides filled", () => {
    renderWithProviders(
      <BilingualEditor
        label="Hero title"
        value={{ en: "Home", ar: "الرئيسية" }}
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.queryByText(/AR missing — public site falls back to EN/i),
    ).not.toBeInTheDocument();
  });

  it("renders the character counter when max is set", () => {
    renderWithProviders(
      <BilingualEditor
        label="Hero title"
        value={{ en: "Home", ar: "" }}
        onChange={vi.fn()}
        enMax={8}
        counter
      />,
    );
    expect(screen.getByText("4/8")).toBeInTheDocument();
  });
});

describe("SaveBar / StatCard / FormField control seams", () => {
  it("SaveBar: Save+Discard disabled when clean, enabled when dirty", () => {
    renderWithProviders(
      <SaveBar dirty={false} saving={false} onSave={vi.fn()} onDiscard={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: /^Save$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Discard/i })).toBeDisabled();
  });

  it("SaveBar dirty enables Save and Discard; Discard fires callback", () => {
    const onDiscard = vi.fn();
    renderWithProviders(<SaveBar dirty onSave={vi.fn()} onDiscard={onDiscard} />);
    expect(screen.getByRole("button", { name: /^Save$/i })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /Discard/i }));
    expect(onDiscard).toHaveBeenCalled();
  });

  it("SaveBar readOnly shows reason note and no buttons", () => {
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
  });

  it("StatCard value is dir=ltr; disabledReason renders lock text and aria-disabled", () => {
    renderWithProviders(
      <StatCard label="Inquiries" value={3} disabledReason="Read-only for your role" />,
    );
    const value = screen.getByText("3");
    expect(value).toHaveAttribute("dir", "ltr");
    expect(screen.getByText("Read-only for your role")).toBeInTheDocument();
    expect(value.closest("[aria-disabled]")).toHaveAttribute("aria-disabled", "true");
  });

  it("FormField error renders role=alert with the error id", () => {
    renderWithProviders(
      <FormField id="notes" label="Notes" error="Too long">
        <textarea id="notes" />
      </FormField>,
    );
    expect(screen.getByLabelText("Notes")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Too long");
    expect(screen.getByRole("alert")).toHaveAttribute("id", "notes-error");
  });

  it("FormField hint renders p#id-hint", () => {
    renderWithProviders(
      <FormField id="notes2" label="Notes" hint="Keep short">
        <textarea id="notes2" />
      </FormField>,
    );
    expect(screen.getByText("Keep short")).toHaveAttribute("id", "notes2-hint");
  });
});

describe("Sections toggle reverts on RPC reject", () => {
  it("contact warning + revert to hidden with error alert when RPC returns error", async () => {
    h.from.mockImplementation((table: string) => {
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
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: "denied" } });
    renderWithProviders(<SectionsContentScreen />);
    expect(
      await screen.findByText(/Contact section hidden — the inquiry form is not reachable/i),
    ).toBeInTheDocument();
    const toggle = screen.getByRole("switch", { name: /Toggle contact/i });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await act(async () => {
      activate(toggle);
    });
    expect(await screen.findByText(/Failed to update visibility/i)).toBeInTheDocument();
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"));
  });
});

/** LeadsScreen uses useParams/useNavigate: mount it as the matched route component. */
async function renderLeadsScreen() {
  const { RouterProvider } = await import("@tanstack/react-router");
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const stub = () => null;
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/admin", component: stub }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/admin/leads",
        component: LeadsScreen,
      }),
      createRoute({ getParentRoute: () => rootRoute, path: "/admin/leads/$id", component: stub }),
    ]),
    history: createMemoryHistory({ initialEntries: ["/admin/leads"] }),
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RozenxProvider>
        <AdminI18nBridge>
          <RouterProvider router={router} />
        </AdminI18nBridge>
      </RozenxProvider>
    </QueryClientProvider>,
  );
}

describe("LeadsScreen confirmations and empty states", () => {
  it("empty list renders the empty state", async () => {
    h.from.mockImplementation(() => buildQuery([]));
    await renderLeadsScreen();
    await waitFor(() => expect(screen.getByText(/No inquiries yet/i)).toBeInTheDocument());
  });

  it("CSV confirm dialog lists all 16 columns and exclusions before any fetch runs", async () => {
    await renderLeadsScreen();
    await waitFor(() => expect(screen.getByText("Ada Lovelace")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Export CSV/i }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(/Export leads as CSV/i);
    expect(dialog).toHaveTextContent(/Columns \(16\)/i);
    expect(dialog).toHaveTextContent(/id, created_at, updated_at, full_name/);
    expect(dialog).toHaveTextContent(/Excluded: anti-spam hashes, internal notes/i);
    expect(h.rpc.mock.calls.some(([n]) => String(n) === "update_lead_status")).toBe(false);
  });

  it("bulk move dialog offers only per-row legal targets and sends one RPC per row", async () => {
    await renderLeadsScreen();
    await waitFor(() => expect(screen.getByText("Ada Lovelace")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("checkbox", { name: /Select Ada Lovelace/i }));
    fireEvent.click(screen.getByRole("button", { name: /Move 1 selected/i }));
    const dialog = await screen.findByRole("alertdialog");
    const trigger = withinCombobox(dialog);
    await openSelect(trigger);
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent).sort()).toEqual(["Archived", "In review"]);
    fireEvent.click(screen.getByRole("option", { name: /In review/ }));
    fireEvent.click(screen.getByRole("button", { name: /Move selected leads/i }));
    await waitFor(() =>
      expect(h.rpc.mock.calls.some(([n]) => String(n) === "update_lead_status")).toBe(true),
    );
    const args = rpcCall("update_lead_status");
    expect(args.p_inquiry_id).toBe("i-1");
    expect(args.p_status).toBe("in_review");
    expect(args.p_internal_notes).toBeUndefined();
  });

  function withinCombobox(dialog: HTMLElement) {
    const el = dialog.querySelector('[role="combobox"]');
    if (!el) throw new Error("bulk target combobox not found in dialog");
    return el as HTMLElement;
  }

  it("aria-live polite announcement region exists (new-inquiry announcements)", async () => {
    const { container } = await renderLeadsScreen();
    await waitFor(() => expect(screen.getByText("Ada Lovelace")).toBeInTheDocument());
    expect(container.querySelector('[aria-live="polite"]')).toBeTruthy();
  });
});
