import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RozenxProvider } from "@/components/rozenx/provider";
import { ContactForm } from "@/components/rozenx/contact-form";

vi.mock("@/queries/use-site-settings", () => ({
  useSiteSettings: () => ({ data: undefined }),
}));
vi.mock("@/queries/use-solutions", () => ({
  useSolutions: () => ({ data: undefined }),
}));
vi.mock("@/config/env", () => ({
  env: {
    turnstileSiteKey: "test-site-key",
    supabaseUrl: "",
    supabasePublishableKey: "",
  },
}));

const lsStore = new Map<string, string>();
const lsStub = {
  getItem: (k: string) => lsStore.get(k) ?? null,
  setItem: (k: string, v: string) => void lsStore.set(k, String(v)),
  removeItem: (k: string) => void lsStore.delete(k),
  clear: () => lsStore.clear(),
  key: (i: number) => [...lsStore.keys()][i] ?? null,
};
Object.defineProperty(globalThis, "localStorage", { value: lsStub, configurable: true });
try {
  Object.defineProperty(window, "localStorage", { value: lsStub, configurable: true });
} catch {
  // jsdom fallback
}
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderContactForm(initialLocale: "en" | "ar" = "ar") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <ContactForm />,
  });
  const privacyRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/privacy",
    component: () => <div>Privacy</div>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, privacyRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  return render(
    <QueryClientProvider client={qc}>
      <RozenxProvider initialLocale={initialLocale}>
        <RouterProvider router={router} />
      </RozenxProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  lsStore.clear();
  document.cookie = "rozenx-locale=; Max-Age=0; Path=/";
  window.turnstile = {
    render: (_el, opts) => {
      opts.callback("tok-valid-123");
      return "w-1";
    },
    reset: vi.fn(),
  };
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete window.turnstile;
});

describe("ContactForm regressions", () => {
  it("renders a single consistent file attachment control with no dead URL field", async () => {
    renderContactForm("ar");
    const fileInput = await screen.findByLabelText(/إرفاق ملف/);
    expect(fileInput).toHaveAttribute("type", "file");
    expect(document.querySelector("#contact-attachment_url")).toBeNull();
    expect(screen.getByText(/PDF أو PNG أو JPG أو WEBP أو ZIP/)).toBeInTheDocument();
    expect(screen.queryByText(/رابط خارجي فقط/)).toBeNull();
  });

  it("clears privacy consent validation error immediately when checked", async () => {
    renderContactForm("ar");
    const submit = await screen.findByRole("button", { name: /إرسال الاستفسار/ });
    await act(async () => {
      fireEvent.click(submit);
    });
    expect(await screen.findByText(/يرجى الموافقة على سياسة الخصوصية للمتابعة/)).toBeVisible();

    const checkbox = screen.getByRole("checkbox");
    await act(async () => {
      fireEvent.click(checkbox);
    });
    await waitFor(() => {
      expect(screen.queryByText(/يرجى الموافقة على سياسة الخصوصية للمتابعة/)).toBeNull();
    });
  });

  it("shows localized actionable messages for 400/500 errors and never leaks raw codes", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "server_error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderContactForm("ar");
    fireEvent.change(await screen.findByLabelText(/الاسم الكامل/), {
      target: { value: "سارة أحمد" },
    });
    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), {
      target: { value: "sara@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/أخبرنا عن مشروعك/), {
      target: { value: "أرغب في بناء منصة إدارة عمليات متكاملة." },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("checkbox"));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /إرسال الاستفسار/ }));
    });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/خطأ مؤقت في الخادم/);
    expect(alert.textContent).not.toContain("server_error");
  });

  it("submits cleanly on 202 and resets consent and message", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ inquiry_id: "inq-1", status: "new" }), {
        status: 202,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderContactForm("en");
    fireEvent.change(await screen.findByLabelText(/Full name/), {
      target: { value: "Alex Rivera" },
    });
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: "alex@example.com" },
    });
    const messageInput = screen.getByLabelText(/Tell us about your project/);
    fireEvent.change(messageInput, {
      target: { value: "Looking to scope a bilingual web platform." },
    });
    const checkbox = screen.getByRole("checkbox");
    await act(async () => {
      fireEvent.click(checkbox);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Send inquiry/ }));
    });

    expect(await screen.findByRole("status")).toHaveTextContent(/Your inquiry was received/);
    expect(messageInput).toHaveValue("");
    expect(checkbox).not.toBeChecked();
    expect(window.turnstile?.reset).toHaveBeenCalledTimes(1);
  });
});
