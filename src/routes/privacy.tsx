import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/rozenx/legal-page";
import { pageHead } from "@/components/rozenx/page-shell";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy Policy",
      "How RoZenX collects, protects, retains, and handles contact inquiry data, optional attachments, and privacy requests on rozenx.net.",
      {
        path: "/privacy",
        pageKey: "privacy",
      },
    ),
  component: Page,
});

function Page() {
  return <LegalPage kind="privacy" />;
}
