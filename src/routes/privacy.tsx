import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/rozenx/legal-page";
import { pageHead } from "@/components/rozenx/page-shell";
export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead("Privacy", "RoZenX privacy — legal content outline pending review and publication.", {
      path: "/privacy",
      pageKey: "privacy",
      robots: "noindex, follow",
    }),
  component: Page,
});
function Page() {
  return <LegalPage kind="privacy" />;
}
