import { supabase } from "@/integrations/supabase/client";
import type { AdminRole } from "./auth";

export interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
  role: AdminRole;
  is_active: boolean;
  invited_by: string | null;
  inviter_name: string | null;
  created_at: string;
  updated_at: string;
}

/** Fetch every staff profile (super_admin RLS reads all) and resolve invited-by
 *  names client-side from the same result set. */
export async function listProfiles(): Promise<UserRow[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active, invited_by, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (error || !data) {
    if (error) console.error("[admin users] listProfiles", error.message);
    return [];
  }

  const byId = new Map(data.map((p) => [p.id, p]));
  return data.map((p) => {
    const inviter = p.invited_by ? byId.get(p.invited_by) : undefined;
    return {
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      role: p.role,
      is_active: p.is_active,
      invited_by: p.invited_by,
      inviter_name: inviter ? (inviter.full_name ?? inviter.email) : null,
      created_at: p.created_at,
      updated_at: p.updated_at,
    };
  });
}

/** Update role and/or active flag on one profile. Server trigger writes the
 *  audit row (user.role_change / user.suspend / user.reactivate). */
export async function updateProfile(
  id: string,
  patch: { role?: AdminRole; is_active?: boolean },
): Promise<{ ok: boolean; error: string | null }> {
  const { error } = await supabase.from("profiles").update(patch).eq("id", id);
  if (error) {
    console.error("[admin users] updateProfile", error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export type InviteRole = "content_editor" | "lead_manager" | "viewer";

export interface InvitePayload {
  email: string;
  full_name: string;
  role: InviteRole;
}

/** Invite a staff member via the server route (super_admin only, Bearer token). */
export async function inviteUser(
  accessToken: string,
  payload: InvitePayload,
): Promise<{ ok: boolean; error: string | null }> {
  const res = await fetch("/api/admin-invite-user", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (res.status === 409) return { ok: false, error: "duplicate" };
  if (!res.ok) return { ok: false, error: "server" };
  return { ok: true, error: null };
}
