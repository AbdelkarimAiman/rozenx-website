import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Inquiry = Database["public"]["Tables"]["inquiries"]["Row"];
export type InquiryStatus = Database["public"]["Enums"]["inquiry_status"];

export interface LeadUpdateResult {
  ok: boolean;
  error: string | null;
  /** Postgres/PostgREST error code (42501 role, 23514 illegal transition, P0002 not found). */
  code: string | null;
  data: unknown;
}

/** Atomic status + notes transition via `update_lead_status` RPC (source of truth). */
export async function updateLeadStatus(
  inquiryId: string,
  status: string,
  internalNotes: string | null,
): Promise<LeadUpdateResult> {
  const args: {
    p_inquiry_id: string;
    p_status: InquiryStatus;
    p_internal_notes?: string;
  } = { p_inquiry_id: inquiryId, p_status: status as InquiryStatus };
  if (internalNotes !== null) args.p_internal_notes = internalNotes;
  const { data, error } = await supabase.rpc("update_lead_status", args);
  if (error) return { ok: false, error: error.message, code: error.code ?? null, data: null };
  return { ok: true, error: null, code: null, data: data ?? null };
}

/** Resolve a signed URL for a private attachment (re-issued on every call). */
export async function leadAttachmentSignedUrl(
  attachmentUrl: string,
  expiresIn = 600,
): Promise<{ url: string | null; error: string | null }> {
  // `attachment_url` stores the private storage object path.
  const { data, error } = await supabase.storage
    .from("attachments")
    .createSignedUrl(attachmentUrl, expiresIn);
  if (error) return { url: null, error: error.message };
  return { url: data?.signedUrl ?? null, error: null };
}

/** Audit timeline entries for one inquiry, newest first (keyset page). */
export interface LeadActivityRow {
  id: string;
  action: string;
  actor_email: string | null;
  created_at: string;
  diff: unknown;
}

export async function fetchLeadActivity(
  inquiryId: string,
  pageSize = 50,
): Promise<{ rows: LeadActivityRow[]; hasMore: boolean }> {
  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, action, created_at, diff, actor:profiles!actor_id(email)")
    .eq("target_table", "inquiries")
    .eq("target_id", inquiryId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);

  if (error || !data) {
    if (error) console.error("[admin leads] fetchLeadActivity", error.message);
    return { rows: [], hasMore: false };
  }

  const rows: LeadActivityRow[] = data.slice(0, pageSize).map((r) => ({
    id: r.id,
    action: r.action,
    actor_email: (r.actor as Array<{ email: string | null }> | null)?.[0]?.email ?? null,
    created_at: r.created_at,
    diff: r.diff,
  }));

  return { rows, hasMore: data.length > pageSize };
}

export const LEGAL_TRANSITIONS: Record<string, string[]> = {
  new: ["in_review", "archived"],
  in_review: ["contacted", "archived"],
  contacted: ["won", "archived"],
  won: ["archived"],
  archived: ["in_review"],
} as const;

export function legalNext(status: string): string[] {
  return (LEGAL_TRANSITIONS as Record<string, string[]>)[status] ?? [];
}
