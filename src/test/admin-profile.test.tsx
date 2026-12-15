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
      full_name: "Old Name",
      role: "viewer" as const,
      is_active: true,
      avatar_url: null,
      invited_by: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    role: "viewer" as const,
    status: "authed" as const,
    refresh: vi.fn(),
    signOut: vi.fn(),
  }),
}));

const m = vi.hoisted(() => {
  // Supabase builders are thenable chains: .update(...).eq(...) resolves.
  // Mock the chain itself (returns `this`) plus a `then` shim so `await`
  // on the eq() result resolves to { error: null }.
  const chain: Record<string, unknown> = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    then: (resolve: (v: { error: null }) => void) => {
      resolve({ error: null });
    },
  };
  return {
    profilesChain: chain as unknown as {
      select: ReturnType<typeof vi.fn>;
      eq: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    },
    uploadFn: vi.fn().mockResolvedValue({ data: null, error: null }),
    getPublicUrlFn: vi.fn(() => ({
      data: { publicUrl: "https://cdn.example.com/avatars/me/avatar.jpg" },
    })),
    storageFrom: vi.fn(),
  };
});
m.storageFrom.mockImplementation(() => ({
  upload: m.uploadFn,
  getPublicUrl: m.getPublicUrlFn,
})) as ReturnType<typeof vi.fn>;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => m.profilesChain),
    storage: { from: m.storageFrom },
  },
}));

const { profilesChain } = m;

import ProfileScreen from "@/components/admin/screens/profile-screen";

function renderWithI18n(ui: React.ReactNode) {
  return render(<I18nextProvider i18n={createI18n("en")}>{ui}</I18nextProvider>);
}

beforeEach(() => {
  profilesChain.select.mockReset();
  profilesChain.eq.mockReset();
  profilesChain.update.mockReset();
  profilesChain.select.mockReturnThis();
  profilesChain.eq.mockReturnThis();
  profilesChain.update.mockReturnThis();
  m.uploadFn.mockReset();
  m.uploadFn.mockResolvedValue({ data: null, error: null });
  m.storageFrom.mockReset();
  m.storageFrom.mockImplementation(() => ({
    upload: m.uploadFn,
    getPublicUrl: m.getPublicUrlFn,
  }));
});

describe("admin profile screen", () => {
  it("edits full_name only — payload never contains role", async () => {
    renderWithI18n(<ProfileScreen />);
    expect(screen.getByRole("textbox", { name: /Full name/ })).toHaveValue("Old Name");
    expect(screen.getByRole("textbox", { name: /Email/ })).toHaveAttribute("readonly");
    expect(screen.getByRole("textbox", { name: /Role/ })).toHaveAttribute("readonly");

    const nameInput = screen.getByRole("textbox", { name: /Full name/ });
    fireEvent.change(nameInput, { target: { value: "New Name" } });
    fireEvent.click(screen.getByRole("button", { name: /Save changes/ }));

    await waitFor(() => {
      expect(profilesChain.update).toHaveBeenCalledWith({ full_name: "New Name" });
    });
    const payload = profilesChain.update.mock.calls[0]![0];
    expect("role" in payload).toBe(false);
    expect("is_active" in payload).toBe(false);
  });

  it("avatar upload writes avatars bucket then avatar_url column", async () => {
    renderWithI18n(<ProfileScreen />);
    const input = document.getElementById("profile-avatar") as HTMLInputElement;
    const file = new File(["hello"], "avatar.png", { type: "image/png" });
    Object.defineProperty(input, "files", { value: [file] });
    fireEvent.change(input);
    await waitFor(() => expect(m.uploadFn).toHaveBeenCalled());
    expect(m.uploadFn.mock.calls[0]![0]).toBe("me/avatar.png");
    expect((m.uploadFn.mock.calls[0]![2] as { upsert?: boolean }).upsert).toBe(true);
    expect(profilesChain.update).toHaveBeenCalledWith({
      avatar_url: "https://cdn.example.com/avatars/me/avatar.jpg",
    });
  });
});
