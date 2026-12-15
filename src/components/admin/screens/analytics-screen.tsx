import * as React from "react";
import { useTranslation } from "react-i18next";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { EmptyState } from "../empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import { RoleGate } from "../role-gate";
import { StatCard } from "../stat-card";
import {
  useDashboardMetrics,
  type DashboardRange,
  inquiriesInRange,
  pageViewsInRange,
  conversionRate,
  EMPTY_METRICS,
} from "@/queries/admin/use-dashboard-metrics";

const READY_ROLES = ["super_admin", "lead_manager", "viewer"] as const;

/** Lazy heavy chart — recharts ships ONLY inside this screen's chunk. */
const TrendChart = React.lazy(() =>
  import("../analytics-chart").then((mod) => ({ default: mod.TrendChart })),
);

function TrendWidgetSkeleton() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-8 text-center">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

/**
 * Widget-level error boundary: one failing widget never blanks the whole
 * screen (spec A3.3 / per-widget error isolation).
 */
function WidgetFallback({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  return (
    <Card role="alert">
      <CardContent className="space-y-2 p-4">
        <p className="text-sm text-muted-foreground">{t("adminScreenError")}</p>
        <span className="text-xs text-muted-foreground dir-ltr">
          {error?.message ?? String(error)}
        </span>
      </CardContent>
    </Card>
  );
}

class WidgetBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error | null } {
    return { error };
  }

  override render() {
    return this.state.error ? <WidgetFallback error={this.state.error} /> : this.props.children;
  }
}

interface ListItem {
  label: string;
  value: number;
}

function TopList({
  titleKey,
  rows,
  subtitle,
}: {
  titleKey: string;
  rows: ListItem[];
  subtitle?: string | undefined;
}) {
  const { t } = useTranslation();
  return (
    <WidgetBoundary>
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">{t(titleKey)}</CardTitle>
          {subtitle ? <Badge variant="secondary">{subtitle}</Badge> : null}
        </CardHeader>
        <CardContent className="space-y-1 p-3">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y divide-muted/30">
              {rows.map(({ label, value }, i) => (
                <li key={i} className="flex justify-between min-h-10 items-center gap-3">
                  <span className="text-sm truncate" title={label}>
                    {label}
                  </span>
                  <span className="text-sm font-medium tabular-nums" dir="ltr">
                    {value.toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </WidgetBoundary>
  );
}

const LOCKED_EVENTS = [
  "page_view",
  "section_view",
  "cta_click",
  "form_start",
  "form_submit",
  "language_switch",
  "theme_switch",
  "contact_flow_start",
  "contact_flow_submit",
  "inquiry_created",
  "lead_status_changed",
  "referral_recorded",
] as const;

export default function AnalyticsScreen() {
  const { t } = useTranslation();
  const [range, setRange] = React.useState<"7" | "30" | "90">("30");
  const days = Number(range) as DashboardRange;

  const { role } = useAdminAuth();
  const metrics = useDashboardMetrics(
    days,
    role !== null && (READY_ROLES as readonly string[]).includes(role),
    role ?? undefined,
  );
  const m = metrics.data ?? EMPTY_METRICS;

  const pageViews = pageViewsInRange(m, days);
  const inquiries = inquiriesInRange(m, days);
  const conversion = conversionRate(m, days);
  const unreadNew = (m.inquiries_by_status ?? {})["new"] ?? 0;

  const { data: trend, error: trendErr } = (() => {
    try {
      return { data: m.daily_trend ?? [], error: null as Error | null };
    } catch (e) {
      return { data: null, error: e instanceof Error ? e : new Error(String(e)) };
    }
  })();
  const topList = (record: Record<string, number> | undefined) =>
    Object.entries(record ?? {})
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

  const emptyRange =
    metrics.isSuccess &&
    pageViews === 0 &&
    inquiries === 0 &&
    (!m.daily_trend || m.daily_trend.length === 0);

  return (
    <RoleGate allowed={READY_ROLES}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{t("adminAnalytics")}</h1>
          <RadioGroup
            value={range}
            onValueChange={(v) => {
              if (v === "7" || v === "30" || v === "90") setRange(v);
            }}
            className="flex-none"
          >
            <div className="flex min-h-11 items-center gap-2">
              <RadioGroupItem value="7" id="range-7" />
              <Label htmlFor="range-7" className="cursor-pointer">
                {t("adminAnalyticsRange7")}
              </Label>
            </div>
            <div className="flex min-h-11 items-center gap-2">
              <RadioGroupItem value="30" id="range-30" />
              <Label htmlFor="range-30" className="cursor-pointer">
                {t("adminAnalyticsRange30")}
              </Label>
            </div>
            <div className="flex min-h-11 items-center gap-2">
              <RadioGroupItem value="90" id="range-90" />
              <Label htmlFor="range-90" className="cursor-pointer">
                {t("adminAnalyticsRange90")}
              </Label>
            </div>
          </RadioGroup>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t("adminAnalyticsPageViews")} value={pageViews} />
          <StatCard label={t("adminAnalyticsInquiries")} value={inquiries} />
          <StatCard
            label={t("adminAnalyticsConversion")}
            value={conversion.toFixed(1)}
            hint={`${conversion.toFixed(1)}% · ${t("adminAnalyticsTarget")}`}
          />
          <StatCard label={t("adminAnalyticsUnread")} value={unreadNew} />
        </div>

        {emptyRange ? (
          <EmptyState title={t("adminAnalyticsEmpty")} />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">{t("adminAnalyticsTrend")}</CardTitle>
                <CardDescription>{t("adminAnalyticsEventsNote")}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="aspect-[4/3]">
                  {metrics.isLoading ? (
                    <TrendWidgetSkeleton aria-busy="true" />
                  ) : metrics.isError ? (
                    <WidgetFallback error={metrics.error ?? null} />
                  ) : trendErr ? (
                    <WidgetFallback error={trendErr} />
                  ) : (
                    <React.Suspense fallback={<TrendWidgetSkeleton />}>
                      <TrendChart
                        data={trend ?? []}
                        ariaLabel={t("adminAnalyticsTrend")}
                        pageViewsLabel={t("adminAnalyticsSeriesPageViews")}
                        inquiriesLabel={t("adminAnalyticsSeriesInquiries")}
                      />
                    </React.Suspense>
                  )}
                </div>
              </CardContent>
            </Card>
            <TopList
              titleKey="adminAnalyticsBreakdownProjectType"
              rows={topList(m.by_project_type)}
            />
            <TopList
              titleKey="adminAnalyticsBreakdownSolution"
              rows={topList(m.by_solution_interest)}
            />
            <TopList
              titleKey="adminAnalyticsBreakdownLocale"
              rows={topList(m.analytics_by_locale)}
            />
            <TopList titleKey="adminAnalyticsBreakdownTheme" rows={topList(m.analytics_by_theme)} />
          </div>
        )}

        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className="w-full min-h-11 text-sm">
              {t("adminAnalyticsEvents")}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-1 p-3 text-xs text-muted-foreground leading-relaxed">
            <p>{t("adminAnalyticsEventsNote")}</p>
            <ul className="list-disc list-inside ps-4">
              {LOCKED_EVENTS.map((ev, i) => (
                <li key={i} dir="ltr">
                  {ev}
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </RoleGate>
  );
}
