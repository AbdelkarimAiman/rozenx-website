/* eslint-disable @typescript-eslint/no-explicit-any */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { LEAD_CSV_COLUMNS, LEAD_CSV_MAX_ROWS, csvRow, leadsCsvFilename } from "@/lib/leads-csv";
import { authenticateStaff, corsHeaders, ipHash, jsonError, readJson } from "./http.server";

const PAGE = 1000;

const STATUSES = ["new", "in_review", "contacted", "won", "archived"] as const;

export interface LeadExportFilters {
  status: string[];
  project_type: string | null;
  from: string | null;
  to: string | null;
  search: string | null;
}

/** Parse/validate export filters from a POST JSON body (invalid fields are dropped). */
function parseFilters(body: unknown): LeadExportFilters {
  const filters: LeadExportFilters = {
    status: [],
    project_type: null,
    from: null,
    to: null,
    search: null,
  };
  if (typeof body !== "object" || body === null) return filters;
  const b = body as Record<string, unknown>;
  const rawStatus = b["status"];
  const statusList = Array.isArray(rawStatus) ? rawStatus : rawStatus ? [rawStatus] : [];
  filters.status = statusList
    .filter((s): s is (typeof STATUSES)[number] =>
      typeof s === "string" ? (STATUSES as readonly string[]).includes(s) : false,
    )
    .map(String);
  const projectType = b["project_type"];
  if (typeof projectType === "string" && projectType.trim()) filters.project_type = projectType;
  const from = b["from"];
  if (typeof from === "string" && /^\d{4}-\d{2}-\d{2}/.test(from))
    filters.from = `${from.slice(0, 10)}T00:00:00.000Z`;
  const to = b["to"];
  if (typeof to === "string" && /^\d{4}-\d{2}-\d{2}/.test(to))
    filters.to = `${to.slice(0, 10)}T23:59:59.999Z`;
  const search = b["search"];
  if (typeof search === "string" && search.trim()) filters.search = search.trim();
  return filters;
}

function applyFilters(query: any, filters: LeadExportFilters): any {
  let q = query;
  if (filters.status.length) q = q.in("status", filters.status as never[]);
  if (filters.project_type) q = q.eq("project_type", filters.project_type);
  if (filters.from) q = q.gte("created_at", filters.from);
  if (filters.to) q = q.lte("created_at", filters.to);
  if (filters.search) {
    const s = `%${filters.search.replace(/[%_,()"]/g, "")}%`;
    q = q.or(`full_name.ilike.${s},email.ilike.${s},message.ilike.${s},company.ilike.${s}`);
  }
  return q;
}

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

  // Filters come from the POST body; a bare GET exports everything (legacy path).
  let filters: LeadExportFilters = {
    status: [],
    project_type: null,
    from: null,
    to: null,
    search: null,
  };
  if (request.method === "POST") {
    const parsed = await readJson(request);
    if (!parsed.ok) return withCors(request, parsed.response);
    filters = parseFilters(parsed.body);
  }

  // Reads run as the signed-in staff member, so the database's own access rules still apply.
  const { count, error } = await applyFilters(
    auth.supabase.from("inquiries").select("id", { count: "exact", head: true }),
    filters,
  );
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
    diff: {
      rows: count,
      filters: {
        status: filters.status,
        project_type: filters.project_type,
        from: filters.from,
        to: filters.to,
        search: filters.search,
      },
    },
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
      const page = await applyFilters(
        auth.supabase
          .from("inquiries")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id"),
        filters,
      ).range(offset, Math.min(offset + PAGE, count) - 1);
      if (page.error) {
        console.error("[csv-export-leads] page", page.error.message);
        controller.error(new Error("Export failed"));
        return;
      }
      if (page.data.length === 0) {
        controller.close();
        return;
      }
      controller.enqueue(
        encoder.encode(page.data.map((row: Record<string, unknown>) => csvRow(row)).join("")),
      );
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
