import { createFileRoute, notFound } from "@tanstack/react-router";
import { DetailPage } from "@/components/rozenx/detail-page";
import { pageHead } from "@/components/rozenx/page-shell";
import { services, normalizeOffering } from "@/lib/site-content";
import { fetchServiceBySlug } from "@/services/services.service";
import { isSupabaseConfigured } from "@/config/env";
import { loadSeoContext, buildSeoHead, serviceJsonLd, breadcrumbJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/services/$slug")({
  loader: async ({ params }) => {
    let row;
    if (isSupabaseConfigured) {
      const raw = await fetchServiceBySlug(params.slug);
      if (!raw) throw notFound();
      row = normalizeOffering(raw as Record<string, unknown>, "service");
    } else {
      const found = services.find((item) => item.slug === params.slug && item.is_published);
      if (!found) throw notFound();
      row = found;
    }
    const pageKey = `service:${params.slug}`;
    const path = `/services/${params.slug}`;
    const seo = await loadSeoContext(pageKey);
    const head = buildSeoHead({
      pageKey,
      path,
      title: row.title_en,
      description: row.summary_en,
      type: "website",
      seoRow: seo.seoRow,
      settings: seo.settings,
      jsonLd: [
        serviceJsonLd(row as unknown as Record<string, unknown>, "service"),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Services", path: "/#services" },
          { name: row.title_en, path },
        ]),
      ],
    });
    return { row, head };
  },
  head: ({ loaderData }) =>
    loaderData?.head ??
    pageHead(
      loaderData?.row.title_en ?? "Page not found",
      loaderData?.row.summary_en ?? "This RoZenX service is not available.",
      { path: "/services/" },
    ),
  component: Page,
});
function Page() {
  const { row } = Route.useLoaderData();
  return <DetailPage row={row} kind="service" />;
}
