import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildSeoHead } from "@/lib/seo";

export function pageHead(
  title: string,
  description = "RoZenX — Human-led multidisciplinary operational excellence.",
  opts?: {
    path?: string;
    pageKey?: string;
    type?: "website" | "article" | "object";
    robots?: string;
    jsonLd?: unknown[];
  },
) {
  const path = opts?.path ?? "/";
  return buildSeoHead({
    pageKey: opts?.pageKey ?? "home",
    path,
    title,
    description,
    type: opts?.type ?? "website",
    ...(opts?.robots ? { robots: opts.robots } : {}),
    jsonLd: opts?.jsonLd ?? [],
  });
}
export function PageShell({ kind }: { kind: string }) {
  const { t } = useTranslation();
  return (
    <main id="main" tabIndex={-1} className="site-container min-h-[60vh] py-24">
      <p className="section-label">RoZenX</p>
      <h1 className="section-title mt-5">{t(kind)}</h1>
      <p className="mt-6 text-muted-foreground">{t("pending")}</p>
      <Button variant="outline" asChild className="mt-10">
        <Link to="/">
          <ArrowLeft className="rtl:rotate-180" />
          {t("back")}
        </Link>
      </Button>
    </main>
  );
}
