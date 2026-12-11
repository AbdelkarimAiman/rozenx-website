import { createFileRoute, notFound } from "@tanstack/react-router";
import { DetailPage } from "@/components/rozenx/detail-page";
import { pageHead } from "@/components/rozenx/page-shell";
import { solutions, normalizeOffering } from "@/lib/site-content";
import { fetchSolutionBySlug } from "@/services/solutions.service";
import { isSupabaseConfigured } from "@/config/env";
import { loadSeoContext, buildSeoHead, serviceJsonLd, breadcrumbJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/solutions/$slug")({
  loader: async ({ params }) => {
    let row;
    if (isSupabaseConfigured) {
      const raw = await fetchSolutionBySlug(params.slug);
      if (!raw) throw notFound();
      row = normalizeOffering(raw as Record<string, unknown>, "solution");
    } else {
      const found = solutions.find((item) => item.slug === params.slug && item.is_published);
      if (!found) throw notFound();
      row = found;
    }
    const pageKey = `solution:${params.slug}`;
    const path = `/solutions/${params.slug}`;
    const seo = await loadSeoContext(pageKey);
    const head = buildSeoHead({
      pageKey,
      path,
      title: row.title_en,
      description: row.pitch_en ?? row.summary_en,
      type: "website",
      seoRow: seo.seoRow,
      settings: seo.settings,
      jsonLd: [
        serviceJsonLd(row as unknown as Record<string, unknown>, "solution"),
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Solutions", path: "/#solutions" },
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
      loaderData?.row.pitch_en ??
        loaderData?.row.summary_en ??
        "This RoZenX solution is not available.",
      { path: "/solutions/" },
    ),
  component: Page,
});
function Page() {
  const { row } = Route.useLoaderData();
  return <DetailPage row={row} kind="solution" />;
}
