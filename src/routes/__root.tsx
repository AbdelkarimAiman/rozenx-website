import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";

import appCss from "../styles.css?url";
import { reportRuntimeError } from "../lib/error-reporting";
import { RozenxProvider } from "@/components/rozenx/provider";
import { Header, Footer } from "@/components/rozenx/shell";
import { PublicGuard } from "@/components/rozenx/maintenance";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { useTranslation } from "react-i18next";
import { useLocation } from "@tanstack/react-router";
import { LOCALE_COOKIE, type Locale } from "@/lib/preferences";

const getInitialLocale = createServerFn({ method: "GET" }).handler(
  async (): Promise<Locale | undefined> => {
    const raw = getCookie(LOCALE_COOKIE);
    return raw === "ar" || raw === "en" ? raw : undefined;
  },
);

function NotFoundComponent() {
  const { t } = useTranslation();
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-[65vh] items-center justify-center bg-background px-4 py-16"
    >
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("notFound")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("notFoundText")}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("back")}
          </Link>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const { t } = useTranslation();
  const router = useRouter();
  useEffect(() => {
    reportRuntimeError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-[65vh] items-center justify-center bg-background px-4 py-16"
    >
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("errorTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("errorDescription")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("errorRetry")}
          </Button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("back")}
          </a>
        </div>
      </div>
    </main>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => {
    try {
      const initialLocale = await getInitialLocale();
      return { initialLocale };
    } catch {
      return { initialLocale: undefined };
    }
  },
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "RoZenX — Official Website" },
      {
        name: "description",
        content: "RoZenX — Human-led multidisciplinary operational excellence.",
      },
      { name: "author", content: "RoZenX" },
      { property: "og:title", content: "RoZenX — Official Website" },
      {
        property: "og:description",
        content: "RoZenX — Human-led multidisciplinary operational excellence.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#5b3df5" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "alternate icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
    ],
    scripts: [{ src: "/theme-init.js" }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const data = Route.useLoaderData() as { initialLocale?: Locale } | undefined;
  const initialLocale = data?.initialLocale;
  return (
    <html
      lang={initialLocale ?? "en"}
      dir={initialLocale === "ar" ? "rtl" : undefined}
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const data = Route.useLoaderData() as { initialLocale?: Locale } | undefined;
  const location = useLocation();
  const admin = location.pathname.startsWith("/admin");

  return (
    <QueryClientProvider client={queryClient}>
      <RozenxProvider initialLocale={data?.initialLocale}>
        {/* Public header is suppressed on /admin/* (ENG Gate 3 C1): staff
            chrome (admin shell) replaces it, and the public nav must never
            render above login/admin screens. */}
        {!admin && <Header />}
        {!admin ? (
          <PublicGuard admin={false}>
            <Outlet />
          </PublicGuard>
        ) : (
          <Outlet />
        )}
        {!admin && <Footer />} <Toaster />
      </RozenxProvider>
    </QueryClientProvider>
  );
}
