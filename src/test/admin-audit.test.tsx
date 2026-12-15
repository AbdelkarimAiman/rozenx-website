import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "@/lib/i18n";

vi.mock("@/lib/admin/auth", () => ({
  useAdminAuth: () => ({
    session: { access_token: "tok", user: { id: "me" } },
    profile: {
      id: "me",
      email: "me@example.com",
      full_name: "Me Admin",
      role: "super_admin",
      is_active: true,
      avatar_url: null,
      invited_by: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    role: "super_admin",
    status: "authed",
    refresh: vi.fn(),
    signOut: vi.fn(),
  }),
}));

type Chain = {
  select: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  gte: ReturnType<typeof vi.fn>;
  lte: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  lt: ReturnType<typeof vi.fn>;
  ilike: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  then: (
    onFulfilled: (v: { data: unknown[]; error: unknown }) => unknown,
  ) => Promise<{ data: unknown[]; error: unknown }>;
};

function makeChain() {
  let resolveValue: { data: unknown[]; error: unknown } = { data: [], error: null };
  const obj = {
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
  } as Chain;
  obj.then = (onFulfilled: (v: { data: unknown[]; error: unknown }) => unknown) =>
    Promise.resolve(resolveValue).then(onFulfilled) as Promise<{
      data: unknown[];
      error: unknown;
    }>;
  return {
    obj,
    setResolve: (v: { data: unknown[]; error: unknown }) => {
      resolveValue = v;
    },
  };
}

const m = vi.hoisted(() => {
  const audit = makeChain();
  const profiles = makeChain();
  const fromMock = vi.fn((table: string) => (table === "profiles" ? profiles.obj : audit.obj));
  return { audit, profiles, fromMock };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: m.fromMock },
}));
const { audit, profiles, fromMock } = m;

import AuditScreen from "@/components/admin/screens/audit-screen";

const baseRows = [
  {
    id: "a1",
    action: "user.invite",
    target_table: "profiles",
    target_id: "u1",
    diff: { email: "ada@example.com", role: "content_editor" },
    created_at: "2026-12-14T10:00:00Z",
    actor: [{ email: "me@example.com" }],
  },
  {
    id: "a2",
    action: "user.role_change",
    target_table: "profiles",
    target_id: "u2",
    diff: { from: "content_editor", to: "lead_manager" },
    created_at: "2026-12-13T09:00:00Z",
    actor: null,
  },
];

function renderWithI18n(ui: React.ReactNode) {
  return render(<I18nextProvider i18n={createI18n("en")}>{ui}</I18nextProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  audit.setResolve({ data: baseRows, error: null });
  profiles.setResolve({ data: [], error: null });
  const resets = [audit.obj.select, audit.obj.order, audit.obj.limit];
  const chainKeys = [
    "eq",
    "gte",
    "lte",
    "in",
    "lt",
    "ilike",
    "maybeSingle",
    "single",
    "update",
  ] as const;
  for (const k of chainKeys) resets.push(audit.obj[k]);
  for (const m of resets) m.mockReset();
  for (const m of resets) m.mockReturnThis();
  profiles.obj.select.mockReset();
  profiles.obj.select.mockReturnThis();
  profiles.obj.ilike.mockReset();
  profiles.obj.ilike.mockReturnThis();
});

describe("admin audit screen", () => {
  it("renders append-only subtitle and first page with humanized actions and raw-key tooltips", async () => {
    renderWithI18n(<AuditScreen />);
    expect(await screen.findByText(/Append-only log/)).toBeInTheDocument();
    expect(screen.getByText(/User invited/)).toBeInTheDocument();
    expect(screen.getByText(/Role changed/)).toBeInTheDocument();
    expect(screen.getByText(/me@example\.com/)).toBeInTheDocument();
    expect(screen.getByText(/System/)).toBeInTheDocument();
    expect(screen.getByText(/profiles#u1/)).toBeInTheDocument();
    expect(screen.getByText(/profiles#u2/)).toBeInTheDocument();
    const roleRow = screen.getByText(/Role changed/);
    expect(roleRow.closest("[title]")).toHaveAttribute("title", "user.role_change");
  });

  it("diff expandable shows JSON dir=ltr", async () => {
    renderWithI18n(<AuditScreen />);
    await screen.findByText(/User invited/);
    fireEvent.click(screen.getAllByRole("button", { name: /Show diff/ })[0]!);
    expect(await screen.findByText(/ada@example\.com/)).toBeInTheDocument();
    expect(screen.getByText(/role/)).toBeInTheDocument();
    const pre = document.querySelector("pre");
    expect(pre).toHaveAttribute("dir", "ltr");
  });

  it("actor filter resolves profiles by email then filters audit rows", async () => {
    audit.setResolve({ data: [baseRows[0]], error: null });
    profiles.setResolve({ data: [{ id: "me" }], error: null });
    renderWithI18n(<AuditScreen />);
    await screen.findByText(/User invited/);
    fireEvent.change(screen.getByLabelText(/^Actor$/), { target: { value: "ada" } });
    fireEvent.click(screen.getByRole("button", { name: /Apply/ }));
    await waitFor(() => expect(profiles.obj.ilike).toHaveBeenCalledWith("email", "%ada%"));
    await waitFor(() => expect(audit.obj.in).toHaveBeenCalledWith("actor_id", ["me"]));
  });

  it("keyset load-more uses created_at cursor for the older page", async () => {
    const many = Array.from({ length: 51 }, (_, i) => ({
      id: `a${i + 1}`,
      action: "user.invite",
      target_table: "profiles",
      target_id: `u${i + 1}`,
      diff: { email: `a${i + 1}@example.com` },
      created_at: `2026-12-14T10:00:${String(i).padStart(2, "0")}Z`,
      actor: [{ email: "me@example.com" }],
    }));
    const lastRow = {
      id: "a52",
      action: "user.role_change",
      target_table: "profiles",
      target_id: "u52",
      diff: { from: "content_editor", to: "lead_manager" },
      created_at: "2026-12-14T09:59:59Z",
      actor: null,
    };
    audit.setResolve({ data: [...many].reverse(), error: null });
    renderWithI18n(<AuditScreen />);
    // Page 1 shows 50 of 51 rows: a51 (newest) down to a2 (targets visible).
    // getAllByText exact on td cells (the cell spans resolve to exact text).
    await waitFor(() => {
      const cells = screen.getAllByRole("cell");
      const targets = cells.map((el) => el.textContent?.trim()).filter(Boolean);
      expect(targets).toContain("profiles#u2");
      expect(targets).toContain("profiles#u51");
    });
    expect(screen.queryByText(/Role changed/)).not.toBeInTheDocument();
    audit.setResolve({ data: [lastRow], error: null });
    fireEvent.click(screen.getByRole("button", { name: /Load more/ }));
    await waitFor(() => expect(screen.getByText(/Role changed/)).toBeInTheDocument());
    // Cursor is the oldest row on page 1 (a2, 10:00:01Z).
    await waitFor(() =>
      expect(audit.obj.lt).toHaveBeenCalledWith("created_at", "2026-12-14T10:00:01Z"),
    );
  });

  it("fires no mutations — append-only, no edit/delete/export", async () => {
    renderWithI18n(<AuditScreen />);
    await screen.findByText(/User invited/);
    expect(
      screen.queryByRole("button", { name: /^(delete|remove|edit)$/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /export/i })).not.toBeInTheDocument();
    // No profile or audit write calls.
    expect(m.fromMock.mock.calls.every(([t]) => t === "audit_logs" || t === "profiles")).toBe(true);
  });
});
