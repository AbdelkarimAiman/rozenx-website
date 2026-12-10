import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
export function pageHead(
  title: string,
  description = "RoZenX — human multidisciplinary operational excellence.",
) {
  return {
    meta: [
      { title: `${title} | RoZenX` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | RoZenX` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
export function PageShell({ kind }: { kind: string }) {
  const { t } = useTranslation();
  return (
    <main id="main" tabIndex={-1} className="site-container min-h-[60vh] py-24">
      <p className="section-label">RoZenX</p>
      <h1 className="section-title mt-5">{t(kind)}</h1>
      <p className="mt-6 text-muted-foreground">
        {t(kind === "login" || kind === "admin" ? "adminPending" : "pending")}
      </p>
      <Button variant="outline" asChild className="mt-10">
        <Link to="/">
          <ArrowLeft className="rtl:rotate-180" />
          {t("back")}
        </Link>
      </Button>
    </main>
  );
}
