import type { ReactNode } from "react";
import { useAdminAuth, type AdminRole } from "@/lib/admin/auth";
import { AccessDenied } from "./access-denied";

/**
 * Per-route authorization gate (UX layer; server RLS remains the source of
 * truth). Admitted roles render `children`; everyone else gets
 * <AccessDenied/> and the guarded subtree never mounts — so data hooks
 * inside stay disabled and zero fetches fire for forbidden roles.
 *
 * Usage in a lazy screen:
 *   <RoleGate allowed={["super_admin"]}>…screen…</RoleGate>
 */
export function RoleGate({
  allowed,
  children,
}: {
  allowed: readonly AdminRole[];
  children: ReactNode;
}) {
  const { role } = useAdminAuth();
  if (role === null || !allowed.includes(role)) {
    return <AccessDenied signedInRole={role} required={allowed} />;
  }
  return <>{children}</>;
}
