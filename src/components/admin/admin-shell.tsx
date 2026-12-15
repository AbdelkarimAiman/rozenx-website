import { type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
  BarChart3,
  ChevronRight,
  FileText,
  Globe2,
  LayoutDashboard,
  LogOut,
  Monitor,
  Moon,
  ScrollText,
  Search,
  Settings,
  Sun,
  User,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { usePreferences } from "@/components/rozenx/provider";
import { Brand } from "@/components/rozenx/shell";
import { roleLabelKey, useAdminAuth, type AdminRole } from "@/lib/admin/auth";
import type { Theme } from "@/lib/preferences";
import { useState } from "react";

type NavItem = {
  to: string;
  labelKey: string;
  icon: typeof LayoutDashboard;
  roles: readonly AdminRole[] | "all";
  exact?: boolean;
};

const CONTENT_ROUTES: readonly { suffix: string; labelKey: string }[] = [
  { suffix: "hero", labelKey: "adminContentHero" },
  { suffix: "services", labelKey: "adminContentServices" },
  { suffix: "solutions", labelKey: "adminContentSolutions" },
  { suffix: "process", labelKey: "adminContentProcess" },
  { suffix: "portfolio", labelKey: "adminContentPortfolio" },
  { suffix: "faq", labelKey: "adminContentFaq" },
  { suffix: "navigation", labelKey: "adminContentNavigation" },
  { suffix: "seo", labelKey: "adminContentSeo" },
  { suffix: "sections", labelKey: "adminContentSections" },
];

function canSee(roles: NavItem["roles"], role: AdminRole | null): boolean {
  return role !== null && (roles === "all" || roles.includes(role));
}

function initials(name: string | null, email: string): string {
  const source = (name ?? "").trim() || email.split("@")[0] || "";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function SidebarNav() {
  const { t } = useTranslation();
  const { role } = useAdminAuth();
  const { pathname } = useLocation();

  const mainItems: NavItem[] = [
    {
      to: "/admin",
      labelKey: "adminNavDashboard",
      icon: LayoutDashboard,
      roles: "all",
      exact: true,
    },
  ];
  const contentItems: NavItem[] = CONTENT_ROUTES.map((r) => ({
    to: `/admin/content/${r.suffix}`,
    labelKey: r.labelKey,
    icon: FileText,
    roles: "all",
  }));
  const opsItems: NavItem[] = [
    {
      to: "/admin/leads",
      labelKey: "adminNavLeads",
      icon: Users,
      roles: ["super_admin", "lead_manager"],
    },
    {
      to: "/admin/analytics",
      labelKey: "adminNavAnalytics",
      icon: BarChart3,
      roles: ["super_admin", "lead_manager", "viewer"],
    },
    {
      to: "/admin/users",
      labelKey: "adminNavUsers",
      icon: Users,
      roles: ["super_admin"],
    },
    {
      to: "/admin/audit",
      labelKey: "adminNavAudit",
      icon: ScrollText,
      roles: ["super_admin"],
    },
  ];
  const systemItems: NavItem[] = [
    {
      to: "/admin/settings",
      labelKey: "adminNavSettings",
      icon: Settings,
      roles: "all",
    },
  ];

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);

  const renderGroup = (labelKey: string | null, items: NavItem[]) => {
    const visible = items.filter((i) => canSee(i.roles, role));
    if (visible.length === 0) return null;
    return (
      <SidebarGroup key={labelKey ?? "main"}>
        {labelKey ? <SidebarGroupLabel>{t(labelKey)}</SidebarGroupLabel> : null}
        <SidebarGroupContent>
          <SidebarMenu>
            {visible.map((item) => {
              const Icon = item.icon;
              return (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={isActive(item)} tooltip={t(item.labelKey)}>
                    <Link to={item.to as never} aria-current={isActive(item) ? "page" : undefined}>
                      <Icon aria-hidden="true" />
                      <span>{t(item.labelKey)}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  };

  return (
    <>
      {renderGroup(null, mainItems)}
      {renderGroup("adminNavContent", contentItems)}
      {renderGroup(null, opsItems)}
      {renderGroup(null, systemItems)}
    </>
  );
}

function UserChip() {
  const { t } = useTranslation();
  const { profile, role } = useAdminAuth();
  const email = profile?.email ?? "";
  const name = profile?.full_name?.trim() || email;
  return (
    <div className="flex items-center gap-2 px-2 py-1.5">
      <Avatar className="size-8">
        <AvatarFallback aria-hidden="true">
          {initials(profile?.full_name ?? null, email)}
        </AvatarFallback>
      </Avatar>
      <div className="grid min-w-0 flex-1 text-start text-sm leading-tight group-data-[collapsible=icon]:hidden">
        <span className="truncate font-medium">{name}</span>
        <span className="truncate text-xs text-muted-foreground">{t(roleLabelKey(role))}</span>
      </div>
    </div>
  );
}

function AdminTopbar() {
  const { t } = useTranslation();
  const { theme, setTheme, locale, setLocale } = usePreferences();
  const { profile, role, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const email = profile?.email ?? "";
  const name = profile?.full_name?.trim() || email;

  const allNav: NavItem[] = [
    {
      to: "/admin",
      labelKey: "adminNavDashboard",
      icon: LayoutDashboard,
      roles: "all",
      exact: true,
    },
    ...CONTENT_ROUTES.map((r) => ({
      to: `/admin/content/${r.suffix}`,
      labelKey: r.labelKey,
      icon: FileText,
      roles: "all" as const,
    })),
    {
      to: "/admin/leads",
      labelKey: "adminNavLeads",
      icon: Users,
      roles: ["super_admin", "lead_manager"],
    },
    {
      to: "/admin/analytics",
      labelKey: "adminNavAnalytics",
      icon: BarChart3,
      roles: ["super_admin", "lead_manager", "viewer"],
    },
    { to: "/admin/users", labelKey: "adminNavUsers", icon: Users, roles: ["super_admin"] },
    { to: "/admin/audit", labelKey: "adminNavAudit", icon: ScrollText, roles: ["super_admin"] },
    { to: "/admin/settings", labelKey: "adminNavSettings", icon: Settings, roles: "all" },
    { to: "/admin/profile", labelKey: "adminNavProfile", icon: User, roles: "all" },
  ];
  const searchable = allNav.filter((i) => canSee(i.roles, role));

  // Breadcrumb: Admin / [section] / [page]; mirrors RTL via logical layout.
  const segments = pathname.split("/").filter(Boolean); // ["admin", ...rest]
  const rest = segments.slice(1);
  const isDashboard = pathname === "/admin";
  const pageLabelKey = (() => {
    if (isDashboard) return "adminNavDashboard";
    const [a, b] = rest;
    if (a === "content" && b) {
      return CONTENT_ROUTES.find((r) => r.suffix === b)?.labelKey ?? "adminNavContent";
    }
    if (a === "leads") return b ? "adminLeadDetail" : "adminNavLeads";
    if (a === "analytics") return "adminNavAnalytics";
    if (a === "users") return "adminNavUsers";
    if (a === "audit") return "adminNavAudit";
    if (a === "settings") return "adminNavSettings";
    if (a === "profile") return "adminNavProfile";
    return "adminNavDashboard";
  })();
  const showSectionCrumb = rest[0] === "content" && rest.length > 1;

  async function onSignOut() {
    await signOut();
    await navigate({ to: "/admin/login" as never });
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/86 px-3 backdrop-blur sm:px-4">
      <SidebarTrigger aria-label={t("adminMenu")} className="size-11" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            {isDashboard ? (
              <BreadcrumbPage>{t("adminCrumbAdmin")}</BreadcrumbPage>
            ) : (
              <BreadcrumbLink asChild>
                <Link to={"/admin" as never}>{t("adminCrumbAdmin")}</Link>
              </BreadcrumbLink>
            )}
          </BreadcrumbItem>
          {!isDashboard ? (
            <>
              <BreadcrumbSeparator aria-hidden="true">
                <ChevronRight className="rtl:rotate-180" />
              </BreadcrumbSeparator>
              {showSectionCrumb ? (
                <>
                  <BreadcrumbItem className="hidden sm:inline-flex">
                    <BreadcrumbLink asChild>
                      <Link to={"/admin/content/hero" as never}>{t("adminNavContent")}</Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator aria-hidden="true" className="hidden sm:inline-flex">
                    <ChevronRight className="rtl:rotate-180" />
                  </BreadcrumbSeparator>
                </>
              ) : null}
              <BreadcrumbItem>
                {rest.length > 1 && rest[0] !== "content" ? (
                  <BreadcrumbEllipsis aria-hidden="true" className="sm:hidden" />
                ) : null}
                <BreadcrumbPage aria-current="page">{t(pageLabelKey)}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          ) : null}
        </BreadcrumbList>
      </Breadcrumb>
      <Button
        variant="outline"
        className="ms-auto hidden h-9 w-48 justify-start gap-2 text-muted-foreground sm:inline-flex lg:w-64"
        onClick={() => setSearchOpen(true)}
        aria-label={t("adminSearch")}
      >
        <Search aria-hidden="true" />
        <span className="truncate">{t("adminSearch")}</span>
        <kbd className="ms-auto hidden rounded border border-border bg-muted px-1 text-[10px] lg:inline-block">
          Ctrl K
        </kbd>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="ms-auto size-11 sm:hidden"
        onClick={() => setSearchOpen(true)}
        aria-label={t("adminSearch")}
      >
        <Search aria-hidden="true" />
      </Button>
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput placeholder={t("adminSearch")} />
        <CommandList>
          <CommandEmpty>{t("adminSearchEmpty")}</CommandEmpty>
          <CommandGroup>
            {searchable.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.to}
                  value={`${t(item.labelKey)} ${item.to}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    void navigate({ to: item.to as never });
                  }}
                >
                  <Icon aria-hidden="true" />
                  <span>{t(item.labelKey)}</span>
                  <span className="ms-auto text-xs text-muted-foreground" dir="ltr">
                    {item.to}
                  </span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
      <div className="ms-auto flex items-center gap-1 sm:ms-0">
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          title={t("language")}
          aria-label={t("language")}
          onClick={() => setLocale(locale === "en" ? "ar" : "en")}
        >
          <Globe2 aria-hidden="true" />
        </Button>
        <span className="hidden text-xs text-muted-foreground sm:block" aria-hidden="true">
          {locale === "en" ? "EN" : "AR"}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-11" aria-label={t("appearance")}>
              <ThemeIcon aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t("appearance")}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme}
              onValueChange={(v) => {
                if (v === "light" || v === "dark" || v === "system") setTheme(v as Theme);
              }}
            >
              {(["light", "dark", "system"] as const).map((v) => (
                <DropdownMenuRadioItem key={v} value={v}>
                  {t(v)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-11 gap-2 px-2"
              aria-label={t("adminSignedInAs", { name })}
            >
              <Avatar className="size-8">
                <AvatarFallback aria-hidden="true">
                  {initials(profile?.full_name ?? null, email)}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-32 truncate text-sm md:block">{name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-56">
            <DropdownMenuLabel>
              <span className="block truncate">{name}</span>
              <Badge variant="secondary" className="mt-1">
                {t(roleLabelKey(role))}
              </Badge>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void navigate({ to: "/admin/profile" as never })}>
              <User aria-hidden="true" />
              {t("adminNavProfile")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void onSignOut()}>
              <LogOut aria-hidden="true" />
              {t("adminLogout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/**
 * Admin shell (DESIGN-W3-01): SidebarProvider + Sidebar (240px → 64px icon
 * rail → mobile Sheet via the existing ui/sidebar primitive), sticky topbar
 * with breadcrumb / ⌘K search / locale / theme / user menu + logout.
 * Nav groups are role-filtered (spec A2); settings stays visible to all
 * roles (read) with writes gated inside the screen (Batch D).
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "15rem",
          "--sidebar-width-icon": "4rem",
        } as React.CSSProperties
      }
    >
      <Sidebar collapsible="icon">
        <SidebarHeader className="border-b border-sidebar-border">
          <div className="flex h-14 items-center px-3">
            <Link to={"/admin" as never} aria-label={t("adminCrumbAdmin")}>
              <Brand />
            </Link>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarNav />
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border">
          <UserChip />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <AdminTopbar />
        <a href="#admin-main" className="skip-link">
          {t("adminSkip")}
        </a>
        <main id="admin-main" tabIndex={-1} className="min-w-0 flex-1 p-4 text-sm sm:p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
