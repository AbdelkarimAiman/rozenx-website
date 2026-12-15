import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { AuthProvider } from "@/lib/admin/auth-context";
import { useAdminAuth, type AdminProfile } from "@/lib/admin/auth";

// SEC-W3-02/F2 seam: controlled Supabase auth + own-profile read.
const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(),
  maybeSingle: vi.fn(),
  listener: null as ((event: string, session: unknown) => void) | null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: h.getSession,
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

function Probe() {
  const auth = useAdminAuth();
  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <button type="button" onClick={() => void auth.signOut()}>
        Sign out probe
      </button>
    </div>
  );
}

function renderAuthed() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(["admin_leads", "viewer"], [{ id: "lead-1" }]);
  const profile = {
    id: "user-1",
    email: "user@example.com",
    full_name: "Test User",
    role: "viewer",
    is_active: true,
    invited_by: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    avatar_url: null,
  } as AdminProfile;
  h.getSession.mockResolvedValue({ data: { session: { user: { id: "user-1" } } }, error: null });
  h.maybeSingle.mockResolvedValue({ data: profile, error: null });
  h.onAuthStateChange.mockImplementation((cb: (event: string, session: unknown) => void) => {
    h.listener = cb;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return queryClient;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.listener = null;
  h.signOut.mockResolvedValue({ error: null });
});

describe("AuthProvider cache lifecycle (SEC F2)", () => {
  it("manual signOut clears the React Query cache", async () => {
    const queryClient = renderAuthed();
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("authed"));
    expect(queryClient.getQueryData(["admin_leads", "viewer"])).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /sign out probe/i }));

    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("anon"));
    expect(queryClient.getQueryData(["admin_leads", "viewer"])).toBeUndefined();
  });

  it("SIGNED_OUT (expiry) path clears the React Query cache", async () => {
    const queryClient = renderAuthed();
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("authed"));
    expect(h.listener).not.toBeNull();
    expect(queryClient.getQueryData(["admin_leads", "viewer"])).toBeDefined();

    h.listener!("SIGNED_OUT", null);

    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("anon"));
    expect(queryClient.getQueryData(["admin_leads", "viewer"])).toBeUndefined();
  });
});
