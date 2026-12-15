import { createLazyFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin")({
  component: AdminLayout,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
