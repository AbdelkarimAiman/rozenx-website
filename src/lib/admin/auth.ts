import { createContext, useContext } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Locked admin roles (Database enum `role`, baseline:710). */
export type AdminRole = Database["public"]["Enums"]["role"];

/** A row of the `profiles` table (the signed-in user's own profile). */
export type AdminProfile = Database["public"]["Tables"]["profiles"]["Row"];

/**
 * Auth lifecycle for the admin area:
 * - `loading`: session/profile resolution in flight (shell shows skeleton).
 * - `authed`: valid session + active profile with a role.
 * - `anon`: no session (signed out) — layout redirects to /admin/login.
 * - `suspended`: session present but profile missing/inactive (RLS own-read
 *   requires is_active=true, so suspended and no-profile are indistinguishable).
 * - `error`: profile fetch failed (network/RLS error) — layout shows retry.
 */
export type AdminAuthStatus = "loading" | "authed" | "anon" | "suspended" | "error";

export interface AdminAuthState {
  status: AdminAuthStatus;
  session: Session | null;
  profile: AdminProfile | null;
  role: AdminRole | null;
  /** True when an authenticated session was lost (expiry/sign-out by refresh failure). */
  sessionExpired: boolean;
  /** Re-run session + profile resolution (used by the error retry panel). */
  refresh: () => Promise<void>;
  /** Sign out and clear local auth state. */
  signOut: () => Promise<void>;
}

export const AdminAuthContext = createContext<AdminAuthState | null>(null);

/**
 * Read the current admin auth state. Throws when used outside `<AuthProvider>`
 * so wiring mistakes fail loudly instead of silently rendering as signed-out.
 */
export function useAdminAuth(): AdminAuthState {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used within <AuthProvider> (admin layout or login).");
  }
  return ctx;
}

export const ADMIN_ROLES: readonly AdminRole[] = [
  "super_admin",
  "content_editor",
  "lead_manager",
  "viewer",
] as const;

/** i18n key naming a role (used by AccessDenied and the shell user chip). */
export function roleLabelKey(role: AdminRole | null): string {
  switch (role) {
    case "super_admin":
      return "adminRoleSuperAdmin";
    case "content_editor":
      return "adminRoleContentEditor";
    case "lead_manager":
      return "adminRoleLeadManager";
    case "viewer":
      return "adminRoleViewer";
    default:
      return "adminRoleUnknown";
  }
}

/**
 * Post-login / role-home landing (spec A2/A3.1, locked in ENG-W3-01 §1.2):
 * super_admin + lead_manager → /admin metrics dashboard, content_editor →
 * /admin (content variant), viewer → /admin/analytics.
 */
export function roleLanding(role: AdminRole | null): string {
  if (role === "viewer") return "/admin/analytics";
  if (role === "super_admin" || role === "lead_manager" || role === "content_editor") {
    return "/admin";
  }
  return "/admin/login";
}

/** Client surface needed to resolve the caller's own profile. */
export type ProfileClient = Pick<SupabaseClient<Database>, "from">;

/**
 * Fetch the signed-in user's own profile row. RLS ("Read own active profile",
 * baseline:61-62) requires is_active=true, so a suspended account reads as
 * null even though the auth session itself is valid.
 */
export async function fetchOwnProfile(
  client: ProfileClient,
  userId: string,
): Promise<{ profile: AdminProfile | null; error: string | null }> {
  const { data, error } = await client.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) return { profile: null, error: error.message };
  return { profile: data, error: null };
}
