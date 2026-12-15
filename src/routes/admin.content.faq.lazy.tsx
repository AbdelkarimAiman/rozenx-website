import { createLazyFileRoute } from "@tanstack/react-router";
import Screen from "@/components/admin/screens/content/faq-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/content/faq")({
  component: Screen,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
