import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import { corsHeaders, jsonError, jsonResponse, readJson, serviceRoleCaller } from "./http.server";

const schema = z.object({
  action: z.enum(AUDIT_ACTIONS),
  actor_id: z.uuid().nullish(),
  target_table: z.string().max(100).nullish(),
  target_id: z.string().max(200).nullish(),
  diff: z.record(z.string(), z.unknown()).default({}),
  ip_hash: z.string().max(128).nullish(),
});

const withCors = (request: Request, response: Response): Response =>
  new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: { ...Object.fromEntries(response.headers.entries()), ...corsHeaders(request) },
  });

export async function handleAuditLogWriter(request: Request): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  const cors = corsHeaders(request);
  const denied = await serviceRoleCaller(request);
  if (denied) return withCors(request, denied);
  const read = await readJson(request, 256 * 1024);
  if (!read.ok) return withCors(request, read.response);
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) return jsonError(400, "Invalid audit entry", cors);
  const entry = parsed.data;
  const { data, error } = await supabaseAdmin
    .from("audit_logs")
    .insert({
      action: entry.action,
      actor_id: entry.actor_id ?? null,
      target_table: entry.target_table ?? null,
      target_id: entry.target_id ?? null,
      diff: entry.diff as { [key: string]: Json },
      ip_hash: entry.ip_hash ?? null,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23503") return jsonError(400, "Unknown actor", cors);
    console.error("[audit-log-writer]", error.code, error.message);
    return jsonError(500, "Could not write the audit entry", cors);
  }
  return jsonResponse(201, { id: data.id }, cors);
}
