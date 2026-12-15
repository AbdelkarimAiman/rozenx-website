import * as React from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Inbox, Eye, PhoneOutgoing, Trophy, ArrowRight } from "lucide-react";
import { useAdminAuth } from "@/lib/admin/auth";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import {
  useDashboardMetrics,
  inquiriesInRange,
  pageViewsInRange,
  type DashboardMetrics,
} from "@/queries/admin/use-dashboard-metrics";
import { useAdminLeads } from "@/queries/use-admin-leads";
import { RoleGate } from "../role-gate";
import { StatCard } from "../stat-card";
import { StatusBadge } from "../status-badge";
import { EmptyState } from "../empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const ALL_ROLES = ["super_admin", "lead_manager", "content_editor", "viewer"] as const;
const SECTION_ORDER = [
  "hero",
  "services",
  "solutions",
  "process",
  "portfolio",
  "faq",
  "contact",
  "footer",
] as const;

const STATUS_CARD = [
  { status: "new", labelKey: "adminDashboardNew", icon: Inbox },
  { status: "in_review", labelKey: "adminDashboardInReview", icon: Eye },
  { status: "contacted", labelKey: "adminDashboardContacted", icon: PhoneOutgoing },
  { status: "won", labelKey: "adminDashboardWon", icon: Trophy },
] as const;

const STATUS_LABEL_KEY: Record<string, string> = {
  new: "adminDashboardNew",
  in_review: "adminDashboardInReview",
  contacted: "adminDashboardContacted",
  won: "adminDashboardWon",
  archived: "adminDashboardArchived",
};

interface SectionRow {
  section_id: string;
  is_visible: boolean;
}

/** Sections visibility — anon-readable table, staff RLS applies. */
function useSections(on: boolean) {
  return useQuery({
    queryKey: ["dashboard_sections"],
    queryFn: async (): Promise<SectionRow[]> => {
      const { data, error } = await supabase.from("sections_visibility").select("*");
      if (error) throw error;
      const rows = (data ?? []).map((r) => ({
        section_id: String(r.section_id),
        is_visible: !!r.is_visible,
      }));
      return rows.sort(
        (a, b) =>
          SECTION_ORDER.indexOf(a.section_id as (typeof SECTION_ORDER)[number]) -
          SECTION_ORDER.indexOf(b.section_id as (typeof SECTION_ORDER)[number]),
      );
    },
    enabled: on && isSupabaseConfigured,
    staleTime: 60_000,
  });
}

interface RecentItem {
  table: string;
  label: string;
  updated_at: string;
}

const RECENT_SOURCES = [
  { table: "services", labelCol: "title_en", fallbackCol: "slug" },
  { table: "solutions", labelCol: "title_en", fallbackCol: "slug" },
  { table: "portfolio_items", labelCol: "title_en", fallbackCol: "slug" },
  { table: "faqs", labelCol: "question_en", fallbackCol: null },
  { table: "process_steps", labelCol: "title_en", fallbackCol: null },
  { table: "nav_links", labelCol: "label_en", fallbackCol: "href" },
  { table: "seo_metadata", labelCol: "page_key", fallbackCol: null },
] as const;

const AR_COVERAGE_SOURCES = [
  { table: "services", arCol: "title_ar" },
  { table: "solutions", arCol: "title_ar" },
  { table: "portfolio_items", arCol: "title_ar" },
  { table: "faqs", arCol: "question_ar" },
] as const;

/** Content-editor dashboard data: recently updated rows + AR-missing count. */
function useContentDashboard(on: boolean) {
  return useQuery({
    queryKey: ["dashboard_content"],
    queryFn: async () => {
      const recent: RecentItem[] = [];
      await Promise.all(
        RECENT_SOURCES.map(async (src) => {
          const cols = src.fallbackCol
            ? `id,updated_at,${src.labelCol},${src.fallbackCol}`
            : `id,updated_at,${src.labelCol}`;
          const { data, error } = await supabase
            .from(src.table)
            .select(cols)
            .order("updated_at", { ascending: false })
            .limit(3);
          if (error || !data) return;
          for (const row of data as unknown as Record<string, unknown>[]) {
            const label =
              (typeof row[src.labelCol] === "string" && row[src.labelCol]) ||
              (src.fallbackCol && typeof row[src.fallbackCol] === "string"
                ? row[src.fallbackCol]
                : null) ||
              src.table;
            recent.push({
              table: src.table,
              label: String(label),
              updated_at: String((row as { updated_at?: unknown }).updated_at ?? ""),
            });
          }
        }),
      );
      recent.sort((a, b) => b.updated_at.localeCompare(a.updated_at));

      let missingAr = 0;
      await Promise.all(
        AR_COVERAGE_SOURCES.map(async (src) => {
          const { data, error } = await supabase
            .from(src.table)
            .select(`is_published,${src.arCol}`)
            .eq("is_published", true);
          if (error || !data) return;
          for (const row of data as unknown as Record<string, unknown>[]) {
            const v = row[src.arCol];
            if (typeof v !== "string" || !v.trim()) missingAr += 1;
          }
        }),
      );
      return { recent: recent.slice(0, 5), missingAr };
    },
    enabled: on && isSupabaseConfigured,
    staleTime: 60_000,
  });
}

function CardsSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <Card key={i}>
          <CardContent className="space-y-2 p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function MetricsError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <Card role="alert">
      <CardHeader>
        <CardTitle className="text-base">{t("adminScreenError")}</CardTitle>
      </CardHeader>
      <CardContent>
        <Button variant="outline" onClick={onRetry}>
          {t("adminRetry")}
        </Button>
      </CardContent>
    </Card>
  );
}

function StatCardsGrid({ metrics, drillable }: { metrics: DashboardMetrics; drillable: boolean }) {
  const { t } = useTranslation();
  const byStatus = metrics.inquiries_by_status ?? {};
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {STATUS_CARD.map(({ status, labelKey, icon: Icon }) => {
        const count = byStatus[status] ?? 0;
        return (
          <StatCard
            key={status}
            label={t(labelKey)}
            value={count}
            href={drillable ? `/admin/leads?status=${status}` : undefined}
            disabledReason={drillable ? undefined : t("adminReadOnlyReason")}
          >
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Icon aria-hidden="true" className="size-3.5" />
              {t(labelKey)}
            </span>
          </StatCard>
        );
      })}
    </div>
  );
}

function SectionsPanel({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  const sections = useSections(true);
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">{t(titleKey)}</CardTitle>
        <Button asChild variant="ghost" size="sm" className="min-h-11">
          <Link to={"/admin/content/sections" as never}>{t("adminContentSections")}</Link>
        </Button>
      </CardHeader>
      <CardContent>
        {sections.isLoading ? (
          <div className="flex flex-wrap gap-2" aria-busy="true">
            {SECTION_ORDER.map((id) => (
              <Skeleton key={id} className="h-6 w-24" />
            ))}
          </div>
        ) : sections.isError ? (
          <p role="alert" className="text-sm text-muted-foreground">
            {t("adminScreenError")}
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {sections.data?.map((s) => (
              <li key={s.section_id}>
                <Link
                  to={"/admin/content/sections" as never}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="text-sm font-medium capitalize">{s.section_id}</span>
                  <Badge variant={s.is_visible ? "default" : "secondary"}>
                    {s.is_visible ? t("adminOn") : t("adminOff")}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function LatestInquiries() {
  const { t, i18n } = useTranslation();
  const { role } = useAdminAuth();
  const leads = useAdminLeads(role ?? "", { pageSize: 5 });
  const fmt = React.useMemo(
    () => new Intl.DateTimeFormat(i18n.language === "ar" ? "ar" : "en", { dateStyle: "medium" }),
    [i18n.language],
  );

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">{t("adminDashboardLatest")}</CardTitle>
        <Button asChild variant="ghost" size="sm" className="min-h-11">
          <Link to={"/admin/leads" as never}>
            {t("adminDashboardViewAll")}
            <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {leads.isLoading ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        ) : leads.isError ? (
          <div role="alert" className="space-y-3">
            <p className="text-sm text-muted-foreground">{t("adminScreenError")}</p>
            <Button variant="outline" onClick={() => void leads.refetch()}>
              {t("adminRetry")}
            </Button>
          </div>
        ) : !leads.data?.length ? (
          <EmptyState title={t("adminDashboardZeroInquiries")} />
        ) : (
          <div className="overflow-x-auto" tabIndex={0}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("adminDashboardName")}</TableHead>
                  <TableHead scope="col">{t("adminDashboardCompany")}</TableHead>
                  <TableHead scope="col">{t("adminDashboardProjectType")}</TableHead>
                  <TableHead scope="col">{t("adminDashboardStatus")}</TableHead>
                  <TableHead scope="col">{t("adminDashboardReceived")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.data.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link
                        to="/admin/leads/$id"
                        params={{ id: row.id }}
                        className="font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {row.full_name}
                      </Link>
                    </TableCell>
                    <TableCell>{row.company ?? "—"}</TableCell>
                    <TableCell>{row.project_type ?? "—"}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={row.status}
                        label={t(STATUS_LABEL_KEY[row.status] ?? "adminDashboardStatus")}
                      />
                    </TableCell>
                    <TableCell dir="ltr" className="whitespace-nowrap tabular-nums">
                      {row.created_at ? fmt.format(new Date(row.created_at)) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** super_admin / lead_manager variant: drillable cards + latest table + sections. */
function MetricsDashboard() {
  const { t } = useTranslation();
  const metrics = useDashboardMetrics(30);
  const [announcement, setAnnouncement] = React.useState("");
  const prevNew = React.useRef<number | null>(null);

  const newCount = metrics.data?.inquiries_by_status?.["new"] ?? 0;

  React.useEffect(() => {
    if (!metrics.data) return;
    if (prevNew.current !== null && newCount > prevNew.current) {
      setAnnouncement(`${newCount} ${t("adminDashboardNew")}`);
    }
    prevNew.current = newCount;
  }, [metrics.data, newCount, t]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">{t("adminDashboard")}</h1>
        <span aria-live="polite" className="sr-only">
          {announcement}
        </span>
      </div>
      {metrics.isLoading ? (
        <CardsSkeleton />
      ) : metrics.isError || !metrics.data ? (
        <MetricsError onRetry={() => void metrics.refetch()} />
      ) : (
        <StatCardsGrid metrics={metrics.data} drillable />
      )}
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <LatestInquiries />
        </div>
        <SectionsPanel titleKey="adminDashboardSections" />
      </div>
    </div>
  );
}

/** viewer variant: read-only cards + analytics summary, NO inquiries table. */
function ViewerDashboard() {
  const { t } = useTranslation();
  const metrics = useDashboardMetrics(30);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">{t("adminDashboard")}</h1>
      {metrics.isLoading ? (
        <CardsSkeleton />
      ) : metrics.isError || !metrics.data ? (
        <MetricsError onRetry={() => void metrics.refetch()} />
      ) : (
        <>
          <StatCardsGrid metrics={metrics.data} drillable={false} />
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">{t("adminAnalyticsSummary")}</CardTitle>
                <CardDescription>{t("adminAnalyticsEventsNote")}</CardDescription>
              </div>
              <Button asChild variant="outline" className="min-h-11">
                <Link to={"/admin/analytics" as never}>{t("adminAnalytics")}</Link>
              </Button>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <StatCard
                label={t("adminAnalyticsPageViews")}
                value={pageViewsInRange(metrics.data, 30) || metrics.data.unique_sessions_30d || 0}
              />
              <StatCard
                label={t("adminAnalyticsInquiries")}
                value={inquiriesInRange(metrics.data, 30)}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

/** content_editor variant: sections + recent content + AR coverage, zero inquiry data. */
function ContentDashboard() {
  const { t, i18n } = useTranslation();
  const content = useContentDashboard(true);
  const fmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language === "ar" ? "ar" : "en", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [i18n.language],
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">{t("adminDashboard")}</h1>
      <SectionsPanel titleKey="adminDashboardSections" />
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">{t("adminDashboardRecentlyUpdated")}</CardTitle>
          </CardHeader>
          <CardContent>
            {content.isLoading ? (
              <div className="space-y-2" aria-busy="true">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-2/3" />
              </div>
            ) : content.isError ? (
              <div role="alert" className="space-y-3">
                <p className="text-sm text-muted-foreground">{t("adminScreenError")}</p>
                <Button variant="outline" onClick={() => void content.refetch()}>
                  {t("adminRetry")}
                </Button>
              </div>
            ) : !content.data?.recent.length ? (
              <EmptyState title={t("adminNoContent")} />
            ) : (
              <ul className="divide-y">
                {content.data.recent.map((item, i) => (
                  <li
                    key={`${item.table}-${i}`}
                    className="flex min-h-11 items-center justify-between gap-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.label}</span>
                      <span className="block text-xs text-muted-foreground capitalize">
                        {item.table}
                      </span>
                    </span>
                    <span
                      dir="ltr"
                      className="whitespace-nowrap text-xs text-muted-foreground tabular-nums"
                    >
                      {item.updated_at ? fmt.format(new Date(item.updated_at)) : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <StatCard
          label={t("adminDashboardCoverageMissingAr")}
          value={content.data?.missingAr ?? 0}
        />
      </div>
    </div>
  );
}

export default function DashboardScreen() {
  const { role } = useAdminAuth();
  return (
    <RoleGate allowed={ALL_ROLES}>
      {role === "content_editor" ? (
        <ContentDashboard />
      ) : role === "viewer" ? (
        <ViewerDashboard />
      ) : (
        <MetricsDashboard />
      )}
    </RoleGate>
  );
}
