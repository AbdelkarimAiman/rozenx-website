import { createFileRoute, notFound } from "@tanstack/react-router";
import { DetailPage } from "@/components/rozenx/detail-page";
import { pageHead } from "@/components/rozenx/page-shell";
import { services } from "@/lib/site-content";
export const Route = createFileRoute("/services/$slug")({
  loader: ({ params }) => {
    const row = services.find((item) => item.slug === params.slug && item.is_published);
    if (!row) throw notFound();
    return row;
  },
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.title_en ?? "Page not found",
      loaderData?.summary_en ?? "This RoZenX service is not available.",
    ),
  component: Page,
});
function Page() {
  const row = Route.useLoaderData();
  return <DetailPage row={row} kind="service" />;
}
