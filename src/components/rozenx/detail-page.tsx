import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, ChevronRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePreferences } from "./provider";
import { OfferingCard } from "./public-home";
import {
  services,
  solutions,
  publicOfferings,
  localizedField,
  normalizeOffering,
  copy,
  type Offering,
} from "@/lib/site-content";
import { useServices } from "@/queries/use-services";
import { useSolutions } from "@/queries/use-solutions";
import { resolveSolutionProjectType } from "@/lib/builder-handoff";
export function DetailPage({ row, kind }: { row: Offering; kind: "service" | "solution" }) {
  const { locale } = usePreferences();
  const { t } = useTranslation();
  const c = copy[locale];
  const servicesQ = useServices();
  const solutionsQ = useSolutions();
  const liveExplore: Offering[] =
    kind === "service"
      ? servicesQ.data != null
        ? (servicesQ.data as Record<string, unknown>[]).map((r) => normalizeOffering(r, "service"))
        : publicOfferings(services)
      : solutionsQ.data != null
        ? (solutionsQ.data as Record<string, unknown>[]).map((r) =>
            normalizeOffering(r, "solution"),
          )
        : publicOfferings(solutions);
  const ctaLabel =
    localizedField(row as never, "cta_label", locale) ||
    (kind === "solution" ? c.request : locale === "ar" ? "ابدأ مشروعك" : "Start a project");
  const summaryText =
    kind === "solution"
      ? localizedField(row as never, "pitch", locale) ||
        localizedField(row as never, "summary", locale)
      : localizedField(row as never, "summary", locale);
  return (
    <main id="main" tabIndex={-1}>
      <div className="detail-heading">
        <div className="site-container">
          <nav
            aria-label={locale === "ar" ? "مسار الصفحة" : "Breadcrumb"}
            className="mb-10 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
          >
            <Link to="/">{t("home")}</Link>
            <ChevronRight className="size-3 rtl:rotate-180" />
            <Link to="/" hash={kind === "service" ? "services" : "solutions"}>
              {t(kind === "service" ? "services" : "solutions")}
            </Link>
            <ChevronRight className="size-3 rtl:rotate-180" />
            <span>{localizedField(row, "title", locale)}</span>
          </nav>
          <p className="section-label">RoZenX / {t(kind)}</p>
          <h1 className="detail-title">{localizedField(row, "title", locale)}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {summaryText}
          </p>
          <Button asChild className="mt-8">
            <Link
              to="/"
              hash="contact"
              search={{
                project_type:
                  kind === "solution"
                    ? resolveSolutionProjectType(row.slug, row.project_type)
                    : row.project_type,
                ...(kind === "solution" ? { solution_interest: row.slug } : {}),
              }}
            >
              {ctaLabel}
              <ArrowUpRight className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </div>
      <section className="section-band">
        <div className="site-container grid gap-10 md:grid-cols-2">
          <p className="max-w-xl text-muted-foreground">
            {localizedField(row, "description", locale)}
          </p>
          <ul className="space-y-5">
            {(locale === "ar" && row.highlights_ar.length
              ? row.highlights_ar
              : row.highlights_en
            ).map((h) => (
              <li className="flex items-center gap-3" key={h}>
                <Check className="size-5 text-primary" />
                {h}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="section-band">
        <div className="site-container">
          <h2 className="section-title mb-8">
            {locale === "ar" ? "استكشف المزيد" : "Explore more"}
          </h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {liveExplore
              .filter((item) => item.slug !== row.slug && item.is_published !== false)
              .slice(0, 3)
              .map((item, i) => (
                <OfferingCard key={item.slug} row={item} kind={kind} index={i} />
              ))}
          </div>
        </div>
      </section>
    </main>
  );
}
