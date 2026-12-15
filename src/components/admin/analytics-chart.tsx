"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface TrendRow {
  date: string;
  page_views: number;
  inquiries: number;
}

export const TrendChart = ({
  data,
  ariaLabel,
  pageViewsLabel,
  inquiriesLabel,
}: {
  data: TrendRow[];
  ariaLabel: string;
  pageViewsLabel?: string;
  inquiriesLabel?: string;
}) => {
  const { t } = useTranslation();
  const summaryId = React.useId();
  if (!data?.length) return null;

  const pageViewColor = "var(--chart-1)";
  const inquiryColor = "var(--chart-2)";
  const pvLabel = pageViewsLabel ?? t("adminAnalyticsSeriesPageViews");
  const inqLabel = inquiriesLabel ?? t("adminAnalyticsSeriesInquiries");

  return (
    <div className="w-full h-64" role="region" aria-label={ariaLabel} aria-describedby={summaryId}>
      <p id={summaryId} className="sr-only">
        {t("adminAnalyticsTrendSummary")}
      </p>
      {/* Visually-hidden data table: SR users get the same values the chart draws. */}
      <table className="sr-only">
        <caption>{t("adminAnalyticsTrendTableCaption")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("adminAnalyticsDate")}</th>
            <th scope="col">{pvLabel}</th>
            <th scope="col">{inqLabel}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.date}>
              <td dir="ltr">{row.date}</td>
              <td dir="ltr">{row.page_views}</td>
              <td dir="ltr">{row.inquiries}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 20, right: 30, bottom: 40, left: 40 }}>
          <CartesianGrid strokeDasharray="3 3" className="[&_.recharts-grid]:stroke-border" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis
            tickFormatter={(v) => v.toLocaleString()}
            tick={{ fontSize: 11 }}
            className="[&_.recharts-axis]:stroke-border"
          />
          <Tooltip cursor={{ strokeDasharray: "3 3" }} />
          <Legend />
          <Line
            type="monotone"
            dataKey="page_views"
            name={pvLabel}
            stroke={pageViewColor}
            strokeWidth={2}
            dot={{ fill: pageViewColor, strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="inquiries"
            name={inqLabel}
            stroke={inquiryColor}
            strokeWidth={2}
            strokeDasharray="6 3"
            dot={{ fill: inquiryColor, strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

TrendChart.displayName = "TrendChart";
