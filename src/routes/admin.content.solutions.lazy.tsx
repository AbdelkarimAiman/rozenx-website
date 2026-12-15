import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/content/solutions-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/content/solutions")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
