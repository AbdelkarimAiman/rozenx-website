import { createFileRoute, notFound } from "@tanstack/react-router";
import { DetailPage } from "@/components/rozenx/detail-page";
import { pageHead } from "@/components/rozenx/page-shell";
import { solutions } from "@/lib/site-content";
export const Route = createFileRoute("/solutions/$slug")({
  loader: ({ params }) => {
    const row = solutions.find((item) => item.slug === params.slug && item.is_published);
    if (!row) throw notFound();
    return row;
  },
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.title_en ?? "Page not found",
      loaderData?.summary_en ?? "This RoZenX solution is not available.",
    ),
  component: Page,
});
function Page() {
  const row = Route.useLoaderData();
  return <DetailPage row={row} kind="solution" />;
}
