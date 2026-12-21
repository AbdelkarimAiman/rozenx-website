import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/rozenx/legal-page";
import { pageHead } from "@/components/rozenx/page-shell";

export const Route = createFileRoute("/terms")({
  head: () =>
    pageHead(
      "Terms of Use",
      "Terms governing access to rozenx.net, informational Solution Builder estimates, studio showcases, acceptable use, and intellectual property.",
      {
        path: "/terms",
        pageKey: "terms",
      },
    ),
  component: Page,
});

function Page() {
  return <LegalPage kind="terms" />;
}
