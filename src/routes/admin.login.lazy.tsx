import { createLazyFileRoute } from "@tanstack/react-router";
import { LoginCard } from "@/components/admin/login-card";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

export const Route = createLazyFileRoute("/admin/login")({
  component: LoginCard,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
