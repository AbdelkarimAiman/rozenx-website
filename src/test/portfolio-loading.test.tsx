import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RozenxProvider } from "@/components/rozenx/provider";
import { PublicHome } from "@/components/rozenx/public-home";

const portfolioMock = vi.hoisted(() => ({
  isLoading: true,
  data: undefined as Record<string, unknown>[] | undefined,
}));

vi.mock("@/queries/use-portfolio", () => ({
  usePortfolio: () => ({ isLoading: portfolioMock.isLoading, data: portfolioMock.data }),
}));
vi.mock("@/queries/use-site-settings", () => ({
  useSiteSettings: () => ({ data: undefined }),
}));
vi.mock("@/queries/use-services", () => ({
  useServices: () => ({ data: undefined }),
}));
vi.mock("@/queries/use-solutions", () => ({
  useSolutions: () => ({ data: undefined }),
}));
vi.mock("@/queries/use-process-steps", () => ({
  useProcessSteps: () => ({ data: undefined }),
}));
vi.mock("@/queries/use-faqs", () => ({
  useFaqs: () => ({ data: undefined }),
}));
vi.mock("@/queries/use-sections-visibility", () => ({
  useSectionsVisibility: () => ({ data: undefined }),
}));
vi.mock("@/components/rozenx/hero-background", () => ({
  HeroBackground: () => null,
}));
vi.mock("@/components/rozenx/solution-builder", () => ({
  default: () => null,
  SolutionBuilder: () => null,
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
if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
}

function renderHome() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <PublicHome />,
  });
  const serviceRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/services/$slug",
    component: () => null,
  });
  const solutionRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/solutions/$slug",
    component: () => null,
  });
  const privacyRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/privacy",
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, serviceRoute, solutionRoute, privacyRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  return render(
    <QueryClientProvider client={qc}>
      <RozenxProvider initialLocale="ar">
        <RouterProvider router={router} />
      </RozenxProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  lsStore.clear();
  document.cookie = "rozenx-locale=; Max-Age=0; Path=/";
  portfolioMock.isLoading = true;
  portfolioMock.data = undefined;
});

describe("PublicHome #portfolio loading skeleton", () => {
  it("renders 4 skeleton cards while loading and does NOT flash the empty state", async () => {
    portfolioMock.isLoading = true;
    portfolioMock.data = undefined;
    renderHome();

    const busyGrid = await screen.findByLabelText("جارٍ تحميل الأعمال");
    expect(busyGrid).toHaveAttribute("aria-busy", "true");
    expect(busyGrid.children).toHaveLength(4);
    expect(screen.queryByText(/نعمل حالياً على توثيق/)).toBeNull();
  });

  it("renders the empty state only after loading finishes with zero items", async () => {
    portfolioMock.isLoading = false;
    portfolioMock.data = [];
    renderHome();

    expect(await screen.findByText(/نعمل حالياً على توثيق/)).toBeVisible();
    expect(screen.queryByLabelText("جارٍ تحميل الأعمال")).toBeNull();
  });
});
