import { createFileRoute } from "@tanstack/react-router";
import { PageShell, pageHead } from "@/components/rozenx/page-shell";
export const Route = createFileRoute("/admin/$")({
  head: () => pageHead("Admin"),
  component: Page,
});
function Page() {
  return <PageShell kind="admin" />;
}
