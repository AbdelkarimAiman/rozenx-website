import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/audit-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/audit")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
