import { useEffect, useMemo, useRef } from "react";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { AuthProvider } from "@/lib/admin/auth-context";
import { LoginCard } from "@/components/admin/login-card";
import { RozenxProvider } from "@/components/rozenx/provider";

/**
 * Self-contained wrapper for the login tests: LoginCard needs router +
 * auth + i18n/theme providers; this mounts all three with a memory-history
 * router on "/", and reports every navigate() call through `onNavigate`
 * (used to assert the post-login role landing).
 */
export default function LoginCardProbe({
  onNavigate,
}: {
  onNavigate?: (opts: { to: string }) => void;
}) {
  const onNavigateRef = useRef(onNavigate);
  useEffect(() => {
    onNavigateRef.current = onNavigate;
  }, [onNavigate]);

  const router = useMemo(() => {
    const rootRoute = createRootRoute({
      component: () => <Outlet />,
    });
    const indexRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/",
      component: LoginCard,
    });
    const r = createRouter({
      routeTree: rootRoute.addChildren([indexRoute]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    const originalNavigate = r.navigate.bind(r);
    r.navigate = ((opts: { to: string }) => {
      onNavigateRef.current?.(opts);
      return originalNavigate(opts as never).catch(() => undefined);
    }) as typeof r.navigate;
    return r;
  }, []);

  return (
    <RozenxProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </RozenxProvider>
  );
}
