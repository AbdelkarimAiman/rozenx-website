import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/content/hero-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/content/hero")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
