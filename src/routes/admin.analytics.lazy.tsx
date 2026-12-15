import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/analytics-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/analytics")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
