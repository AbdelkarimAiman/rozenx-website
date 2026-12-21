import { lazy, Suspense, useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { TriangleAlert } from "lucide-react";
import { AuthProvider } from "@/lib/admin/auth-context";
import { roleLanding, useAdminAuth } from "@/lib/admin/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminScreenPending } from "./screen-states";
import { registerAdminI18n } from "@/lib/i18n/admin";

// The shell (sidebar/topbar/command palette) is its own lazy chunk so the
// login + layout entry stays small (ENG-W3-01 §4 budget: <=60KB raw).
const AdminShell = lazy(() => import("./admin-shell").then((m) => ({ default: m.AdminShell })));

function AdminLayoutSkeleton() {
  const { t } = useTranslation();
  return (
    <div aria-busy="true" className="flex min-h-svh">
      <span className="sr-only" role="status">
        {t("adminLoading")}
      </span>
      <div className="hidden w-60 flex-col gap-3 border-e border-border bg-card p-4 md:flex">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="mt-auto h-12 w-full" />
      </div>
      <div className="min-w-0 flex-1 space-y-4 p-4 sm:p-6">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

function AdminErrorPanel() {
  const { t } = useTranslation();
  const { refresh } = useAdminAuth();
  return (
    <div className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="flex-row items-center gap-2">
          <TriangleAlert aria-hidden="true" className="size-5 text-destructive" />
          <CardTitle>{t("adminScreenError")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => void refresh()}>
            {t("adminRetry")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Client-side guards (locked §1.2): the browser session is invisible to SSR,
 * so `loading` renders a skeleton — NEVER a redirect — and redirects happen
 * only after client resolution. That is what prevents refresh loops on
 * /admin/*. /admin/login is exempt from the shell (bare centered card).
 */
function AdminGate() {
  const { status, role, sessionExpired, signOut } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isLogin = location.pathname === "/admin/login";
  const suspendHandledRef = useRef(false);

  // Signed-out on a protected admin path → login (session-expired notice when
  // a live session was lost mid-flight).
  useEffect(() => {
    if (!isLogin && status === "anon") {
      const to = sessionExpired
        ? { to: "/admin/login", search: { reason: "expired" as const } }
        : { to: "/admin/login" };
      void navigate(to as never);
    }
  }, [isLogin, status, sessionExpired, navigate]);

  // Suspended (session valid, profile unreadable): sign out once, then login
  // with the suspended notice.
  useEffect(() => {
    if (!isLogin && status === "suspended" && !suspendHandledRef.current) {
      suspendHandledRef.current = true;
      void (async () => {
        await signOut();
        await navigate({
          to: "/admin/login",
          search: { reason: "suspended" as const },
        } as never);
      })();
    }
  }, [isLogin, status, signOut, navigate]);

  // Already signed in visiting /admin/login → role landing.
  useEffect(() => {
    if (isLogin && status === "authed" && role) {
      void navigate({ to: roleLanding(role) } as never);
    }
  }, [isLogin, status, role, navigate]);

  if (isLogin) {
    return <Outlet />;
  }
  if (status === "loading" || status === "anon" || status === "suspended") {
    return <AdminLayoutSkeleton />;
  }
  if (status === "error") {
    return <AdminErrorPanel />;
  }
  return (
    <Suspense fallback={<AdminScreenPending />}>
      <AdminShell>
        <Outlet />
      </AdminShell>
    </Suspense>
  );
}

/** Admin layout component (loaded via admin.lazy.tsx as its own chunk). */
export function AdminLayout() {
  const { i18n } = useTranslation();
  registerAdminI18n(i18n);
  return (
    <AuthProvider>
      <AdminGate />
    </AuthProvider>
  );
}
