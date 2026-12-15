import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/lead-detail-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/leads/$id")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
