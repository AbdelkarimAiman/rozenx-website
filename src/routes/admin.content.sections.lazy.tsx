import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/content/sections-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/content/sections")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
