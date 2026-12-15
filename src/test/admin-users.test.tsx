import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "@/lib/i18n";

const h = vi.hoisted(() => ({
  role: "super_admin" as string,
}));
globalThis.fetch = vi.fn();

vi.mock("@/lib/admin/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/admin/auth")>();
  return {
    ...actual,
    useAdminAuth: () => ({
      session: { access_token: "tok", user: { id: "me" } },
      profile: {
        id: "me",
        email: "me@example.com",
        full_name: "Me Admin",
        role: h.role,
        is_active: true,
        avatar_url: null,
        invited_by: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      role: h.role,
      status: "authed",
      refresh: vi.fn(),
      signOut: vi.fn(),
    }),
  };
});

const chain = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
  single: vi.fn(),
  update: vi.fn().mockReturnThis(),
  ilike: vi.fn().mockReturnThis(),
  gte: vi.fn().mockReturnThis(),
  lte: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  lt: vi.fn().mockReturnThis(),
}));
let resolveValue: { data: unknown[]; error: unknown } = { data: [], error: null };
interface ThenableChain {
  then: (
    onFulfilled: (v: { data: unknown[]; error: unknown }) => unknown,
  ) => Promise<{ data: unknown[]; error: unknown }>;
}
(chain as unknown as ThenableChain).then = (
  onFulfilled: (v: { data: unknown[]; error: unknown }) => unknown,
) =>
  Promise.resolve(resolveValue).then(onFulfilled) as Promise<{
    data: unknown[];
    error: unknown;
  }>;

const fromMock = vi.hoisted(() => vi.fn(() => chain));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: fromMock,
    storage: {
      from: () => ({
        upload: vi.fn(),
        getPublicUrl: () => ({ data: { publicUrl: "https://example.com/x.png" } }),
      }),
    },
  },
}));

import UsersScreen from "@/components/admin/screens/users-screen";

function renderWithI18n(ui: React.ReactNode) {
  return render(<I18nextProvider i18n={createI18n("en")}>{ui}</I18nextProvider>);
}

const rows = [
  {
    id: "me",
    email: "me@example.com",
    full_name: "Me Admin",
    role: "super_admin",
    is_active: true,
    invited_by: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "u2",
    email: "ada@example.com",
    full_name: "Ada Lovelace",
    role: "content_editor",
    is_active: true,
    invited_by: "me",
    created_at: "2026-02-01T00:00:00Z",
    updated_at: "2026-02-01T00:00:00Z",
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  h.role = "super_admin";
  resolveValue = { data: rows, error: null };
});

describe("admin users screen", () => {
  it("lists staff with own row badged You and all columns", async () => {
    renderWithI18n(<UsersScreen />);
    await screen.findByRole("row", { name: /Ada Lovelace/ });
    const adaRow = within(screen.getByRole("row", { name: /Ada Lovelace/ }));
    expect(adaRow.getByText(/ada@example\.com/)).toBeInTheDocument();
    expect(adaRow.getByText(/Content editor/)).toBeInTheDocument();
    expect(adaRow.getByText(/Active/)).toBeInTheDocument();
    expect(adaRow.getByText(/Me Admin/)).toBeInTheDocument(); // invited by
    expect(adaRow.getByText(/Feb/)).toBeInTheDocument(); // joined

    const meRow = within(screen.getByRole("row", { name: /me@example\.com/ }));
    expect(meRow.getByText("You")).toBeInTheDocument();
    expect(meRow.getByText(/Super admin/)).toBeInTheDocument();
  });

  it("filters by search text", async () => {
    renderWithI18n(<UsersScreen />);
    await screen.findByRole("row", { name: /Ada Lovelace/ });
    const search = screen.getByPlaceholderText(/Search by name or email/);
    fireEvent.change(search, { target: { value: "ada" } });
    expect(screen.getByRole("row", { name: /Ada Lovelace/ })).toBeInTheDocument();
    expect(screen.queryByText(/me@example\.com/)).not.toBeInTheDocument();
  });

  it("invites with Bearer token and body; server 409 shows inline duplicate error", async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "duplicate" }), { status: 409 }),
    );
    renderWithI18n(<UsersScreen />);
    await screen.findByRole("row", { name: /Ada Lovelace/ });
    fireEvent.click(screen.getByRole("button", { name: /^Invite$/ }));
    const emailInput = await screen.findByLabelText(/^Email\s*\*/);
    fireEvent.change(emailInput, { target: { value: "ada@example.com" } });
    const nameInput = await screen.findByLabelText(/^Full name\s*\*/);
    fireEvent.change(nameInput, { target: { value: "Ada Lovelace" } });
    fireEvent.click(screen.getByRole("button", { name: /Send invitation/ }));
    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/admin-invite-user",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({ Authorization: "Bearer tok" }),
          body: expect.stringContaining('"email":"ada@example.com"'),
        }),
      ),
    );
    expect(await screen.findByText(/already belongs/)).toBeInTheDocument();
  });

  it("role change on self row is disabled and fires no mutation", async () => {
    renderWithI18n(<UsersScreen />);
    await screen.findByRole("row", { name: /Ada Lovelace/ });
    const buttons = screen.getAllByRole("button", { name: /Change role/ });
    expect(buttons.length).toBe(2);
    expect(buttons[0]).toBeDisabled(); // own row
    fireEvent.click(buttons[0]!);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(chain.update).not.toHaveBeenCalled();
  });

  it("role change confirm updates the profile", async () => {
    renderWithI18n(<UsersScreen />);
    await screen.findByRole("row", { name: /Ada Lovelace/ });
    const buttons = screen.getAllByRole("button", { name: /Change role/ });
    fireEvent.click(buttons[1]!); // Ada's row
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Role/ })); // open role select
    fireEvent.click(screen.getByRole("option", { name: /Viewer/ }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm/ }));
    await waitFor(() => expect(chain.update).toHaveBeenCalledWith({ role: "viewer" }));
  });

  it("last super administrator demotion is disabled with reason", async () => {
    resolveValue = {
      data: [
        { ...rows[0], role: "viewer" }, // signed-in user is a viewer
        { ...rows[1], role: "super_admin", is_active: true }, // ada is the last active super admin
      ],
      error: null,
    };
    renderWithI18n(<UsersScreen />);
    const adaRow = within(await screen.findByRole("row", { name: /Ada Lovelace/ }));
    const button = adaRow.getByRole("button", { name: /Change role/ });
    expect(button).toBeDisabled();
    // F8: the reason is visible text wired via aria-describedby, not title-only.
    expect(button).toHaveAttribute("aria-describedby", "role-reason-u2");
    expect(adaRow.getByText(/last remaining super administrator/)).toBeInTheDocument();
    fireEvent.click(button);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(chain.update).not.toHaveBeenCalled();
  });

  it("suspend confirms and updates is_active only", async () => {
    renderWithI18n(<UsersScreen />);
    await screen.findByRole("row", { name: /Ada Lovelace/ });
    const suspendButtons = screen.getAllByRole("button", { name: /^Suspend$/ });
    fireEvent.click(suspendButtons[1]!);
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: /Confirm/ }));
    await waitFor(() => expect(chain.update).toHaveBeenCalledWith({ is_active: false }));
  });
});
