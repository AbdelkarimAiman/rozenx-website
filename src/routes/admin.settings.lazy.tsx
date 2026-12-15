import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/settings-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/settings")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
