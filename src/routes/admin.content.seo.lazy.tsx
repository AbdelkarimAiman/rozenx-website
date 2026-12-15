import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/content/seo-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/content/seo")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
