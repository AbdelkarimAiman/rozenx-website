import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

/** Range accepted by the `get_dashboard_metrics(p_days)` RPC (validated server-side). */
export type DashboardRange = 7 | 30 | 90;

/** Empty metrics object — helpers stay safe before first load. */
export const EMPTY_METRICS: DashboardMetrics = {
  inquiries_total: 0,
  inquiries_last_7_days: 0,
  inquiries_last_30_days: 0,
  inquiries_by_status: {},
  events_last_30_days: {},
  by_project_type: {},
  by_solution_interest: {},
  analytics_by_locale: {},
  analytics_by_theme: {},
  unique_sessions_30d: 0,
  published: { services: 0, solutions: 0, portfolio_items: 0, faqs: 0 },
  generated_at: "",
} satisfies DashboardMetrics;

export const DASHBOARD_RANGES: readonly DashboardRange[] = [7, 30, 90];

export interface DailyTrendRow {
  date: string;
  page_views: number;
  inquiries: number;
}

/**
 * Shape of `get_dashboard_metrics(p_days)` — aggregates only, no raw rows.
 * Legacy keys are always present; range keys (`inquiries_last_<p_days>_days`,
 * `events_last_<p_days>_days`, `unique_sessions_range`) and `daily_trend`
 * are added by the Wave 3 migration and read defensively below.
 */
export interface DashboardMetrics {
  inquiries_total: number;
  inquiries_last_7_days: number;
  inquiries_last_30_days: number;
  inquiries_by_status: Record<string, number>;
  events_last_30_days: Record<string, number>;
  by_project_type: Record<string, number>;
  by_solution_interest: Record<string, number>;
  analytics_by_locale: Record<string, number>;
  analytics_by_theme: Record<string, number>;
  unique_sessions_30d: number;
  published: {
    services: number;
    solutions: number;
    portfolio_items: number;
    faqs: number;
  };
  generated_at: string;
  range_days?: number;
  unique_sessions_range?: number;
  daily_trend?: DailyTrendRow[];
  [key: string]: unknown;
}

function numberAt(m: DashboardMetrics, key: string): number {
  const v = m[key];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function recordAt(m: DashboardMetrics, key: string): Record<string, number> {
  const v = m[key];
  if (v && typeof v === "object" && !Array.isArray(v)) {
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      out[k] = typeof val === "number" ? val : Number(val) || 0;
    }
    return out;
  }
  return {};
}

/** Inquiries inside the selected range — falls back to the 30-day legacy key. */
export function inquiriesInRange(m: DashboardMetrics, range: DashboardRange): number {
  return numberAt(m, `inquiries_last_${range}_days`);
}

/** Per-event counts inside the selected range — falls back to the legacy 30-day key. */
export function eventsInRange(m: DashboardMetrics, range: DashboardRange): Record<string, number> {
  const rec = recordAt(m, `events_last_${range}_days`);
  return Object.keys(rec).length ? rec : recordAt(m, "events_last_30_days");
}

export function pageViewsInRange(m: DashboardMetrics, range: DashboardRange): number {
  return eventsInRange(m, range)["page_view"] ?? 0;
}

export function uniqueSessionsInRange(m: DashboardMetrics, range: DashboardRange): number {
  const v = m.unique_sessions_range;
  if (typeof v === "number") return v;
  return range === 30 ? (m.unique_sessions_30d ?? 0) : 0;
}

/** Conversion = inquiries / unique sessions (%), divide-by-zero guarded. */
export function conversionRate(m: DashboardMetrics, range: DashboardRange): number {
  const sessions = uniqueSessionsInRange(m, range);
  if (!sessions) return 0;
  return (inquiriesInRange(m, range) / sessions) * 100;
}

/** Page views summed from the daily trend (range-scoped); 0 when unavailable. */
export function totalPageViews(m: DashboardMetrics): number {
  return m.daily_trend?.reduce((sum, row) => sum + (row.page_views ?? 0), 0) ?? 0;
}

/**
 * Aggregated metrics via `get_dashboard_metrics(p_days)` (aggregates only).
 * Polls every 30s while the page is visible and refetches on focus; React
 * Query pauses interval refetches for hidden tabs. No Realtime.
 */
export function useDashboardMetrics(range: DashboardRange = 30, enabled = true, role?: string) {
  return useQuery({
    // Role in the key: a role switch must never serve the previous role's
    // cached aggregates (mirrors admin_leads keying).
    queryKey: ["dashboard_metrics", role ?? "", range],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_dashboard_metrics", { p_days: range });
      if (error) throw error;
      return (data ?? {}) as unknown as DashboardMetrics;
    },
    enabled: enabled && isSupabaseConfigured,
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}
