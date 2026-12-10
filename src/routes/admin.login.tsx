import { createFileRoute } from "@tanstack/react-router";
import { PageShell, pageHead } from "@/components/rozenx/page-shell";
export const Route = createFileRoute("/admin/login")({
  head: () => pageHead("Login"),
  component: Page,
});
function Page() {
  return <PageShell kind="login" />;
}
