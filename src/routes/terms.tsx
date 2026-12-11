import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/rozenx/legal-page";
import { pageHead } from "@/components/rozenx/page-shell";
export const Route = createFileRoute("/terms")({
  head: () =>
    pageHead("Terms", "RoZenX terms — legal content outline pending review and publication.", {
      path: "/terms",
      pageKey: "terms",
    }),
  component: Page,
});
function Page() {
  return <LegalPage kind="terms" />;
}
