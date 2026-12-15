import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/content/services-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/content/services")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
