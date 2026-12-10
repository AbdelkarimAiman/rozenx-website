import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { LEAD_CSV_COLUMNS, LEAD_CSV_MAX_ROWS, csvRow, leadsCsvFilename } from "@/lib/leads-csv";
import { authenticateStaff, corsHeaders, ipHash, jsonError } from "./http.server";

const PAGE = 1000;

const withCors = (request: Request, response: Response): Response =>
  new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: { ...Object.fromEntries(response.headers.entries()), ...corsHeaders(request) },
  });

export async function handleCsvExportLeads(request: Request): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  const cors = corsHeaders(request);
  const auth = await authenticateStaff(request, ["super_admin", "lead_manager"]);
  if (!auth.ok) return withCors(request, auth.response);
  // Reads run as the signed-in staff member, so the database's own access rules still apply.
  const { count, error } = await auth.supabase
    .from("inquiries")
    .select("id", { count: "exact", head: true });
  if (error || count === null) {
    console.error("[csv-export-leads] count", error?.message);
    return jsonError(500, "Could not read leads", cors);
  }
  if (count > LEAD_CSV_MAX_ROWS)
    return jsonError(413, `Too many leads to export at once (limit ${LEAD_CSV_MAX_ROWS})`, cors);

  const audit = await supabaseAdmin.from("audit_logs").insert({
    actor_id: auth.userId,
    action: "lead.export",
    target_table: "inquiries",
    diff: { rows: count },
    ip_hash: await ipHash(request),
  });
  if (audit.error) {
    console.error("[csv-export-leads] audit", audit.error.message);
    return jsonError(500, "Could not record the export", cors);
  }

  const encoder = new TextEncoder();
  let offset = 0;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode("\uFEFF" + LEAD_CSV_COLUMNS.join(",") + "\r\n"));
    },
    async pull(controller) {
      if (offset >= count) {
        controller.close();
        return;
      }
      const page = await auth.supabase
        .from("inquiries")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(offset, Math.min(offset + PAGE, count) - 1);
      if (page.error) {
        console.error("[csv-export-leads] page", page.error.message);
        controller.error(new Error("Export failed"));
        return;
      }
      if (page.data.length === 0) {
        controller.close();
        return;
      }
      controller.enqueue(encoder.encode(page.data.map((row) => csvRow(row)).join("")));
      offset += page.data.length;
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${leadsCsvFilename(new Date())}"`,
      "cache-control": "no-store",
      ...cors,
    },
  });
}
