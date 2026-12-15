import { Outlet, createLazyFileRoute } from "@tanstack/react-router";
import LeadsScreen from "@/components/admin/screens/leads-screen";
import { AdminScreenError, AdminScreenPending } from "@/components/admin/screen-states";

function LeadsPage() {
  return (
    <>
      <LeadsScreen />
      <Outlet />
    </>
  );
}

export const Route = createLazyFileRoute("/admin/leads")({
  component: LeadsPage,
  pendingComponent: AdminScreenPending,
  errorComponent: AdminScreenError,
});
