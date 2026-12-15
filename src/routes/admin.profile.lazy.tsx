import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/profile-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/profile")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
